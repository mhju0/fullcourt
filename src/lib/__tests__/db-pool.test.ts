import { afterEach, describe, expect, it, vi } from "vitest";
import { createDatabase, createDbPool, dbPoolConfig, reportUnverifiedTls, unverifiedTlsReason } from "@/lib/db/pool";
import { Client, type Pool } from "pg";
import { EventEmitter } from "node:events";

const local = "postgresql://test@127.0.0.1:5432/test";
afterEach(() => vi.restoreAllMocks());

describe("database connection lifecycle", () => {
  it("bounds serverless pools and disables pipelining without requiring local TLS", () => {
    expect(dbPoolConfig(local, { VERCEL: "1" })).toMatchObject({
      max: 1, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 5_000, pipeline: false,
    });
    expect(dbPoolConfig(local, {})).toMatchObject({ max: 5 });
    expect(dbPoolConfig(local, {})).not.toHaveProperty("ssl");
    expect(dbPoolConfig(local, { DB_POOL_MAX: "2" }).max).toBe(2);
    for (const value of ["2x", "1.5", "0", "-1", "Infinity"]) {
      expect(dbPoolConfig(local, { VERCEL: "1", DB_POOL_MAX: value }).max).toBe(1);
    }
  });

  it("verifies TLS with the configured CA and rejects URL overrides", () => {
    const env = { DATABASE_SSL_CA: "public-ca-pem" };
    expect(dbPoolConfig(local, env).ssl).toEqual({ ca: "public-ca-pem", rejectUnauthorized: true });
    for (const key of ["ssl", "sslmode", "sslcert", "sslkey", "sslrootcert", "sslnegotiation", "uselibpqcompat"]) {
      expect(() => dbPoolConfig(`${local}?${key}=anything`, env)).toThrow("without SSL query parameters");
    }
  });

  // Without DATABASE_SSL_CA the URL alone decides, and an unverified connection said nothing
  // (audit 2026-12-15, S3).
  describe("unverified TLS in production", () => {
    const production = { VERCEL_ENV: "production" };
    const remote = "postgresql://app:secret-value@db.example.com:6543/postgres";
    const cases: [query: string, verified: boolean][] = [
      ["", false], ["?ssl=0", false], ["?sslmode=disable", false], ["?sslmode=no-verify", false], ["?ssl=no-verify", false],
      ["?uselibpqcompat=true&sslmode=prefer", false], ["?uselibpqcompat=true&sslmode=require", false],
      ["?ssl=true", true], ["?ssl=1", true], ["?sslnegotiation=direct", true],
      ["?sslmode=prefer", true], ["?sslmode=require", true], ["?sslmode=verify-ca", true], ["?sslmode=verify-full", true],
      ["?uselibpqcompat=true&sslmode=verify-full", true],
    ];

    it.each(cases)("reads %j the way the driver does", (query, verified) => {
      vi.spyOn(process, "emitWarning").mockImplementation(() => {});
      const client = new Client({ connectionString: remote + query }) as unknown as { connectionParameters: { ssl: unknown } };
      const ssl = client.connectionParameters.ssl;
      const driverVerifies = ssl === true || (typeof ssl === "object" && ssl !== null && (ssl as { rejectUnauthorized?: boolean }).rejectUnauthorized !== false);
      expect(driverVerifies).toBe(verified);
      expect(unverifiedTlsReason(remote + query, production) === null).toBe(verified);
    });

    it("is silent with a CA, outside production, and when the environment asks for TLS", () => {
      expect(unverifiedTlsReason(remote, { ...production, DATABASE_SSL_CA: "public-ca-pem" })).toBeNull();
      expect(unverifiedTlsReason(remote, { VERCEL_ENV: "preview" })).toBeNull();
      expect(unverifiedTlsReason(remote, {})).toBeNull();
      expect(unverifiedTlsReason(remote, { ...production, PGSSLMODE: "require" })).toBeNull();
    });

    it("says so once at pool creation without quoting the connection string", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      reportUnverifiedTls(`${remote}?sslmode=no-verify`, production);
      expect(error).toHaveBeenCalledExactlyOnceWith(
        "Database TLS is not verified in production: sslmode=no-verify accepts any certificate. Set DATABASE_SSL_CA.");
      expect(String(error.mock.calls[0][0])).not.toMatch(/secret-value|db\.example\.com/);
      error.mockClear();
      reportUnverifiedTls(`${remote}?sslmode=verify-full`, production);
      reportUnverifiedTls(remote, { ...production, DATABASE_SSL_CA: "public-ca-pem" });
      expect(error).not.toHaveBeenCalled();
    });

    // The driver accepts all three; `new URL` throws, and its error carries the string.
    it.each([
      ["an empty host", "postgresql://app:secret-value@/postgres"],
      ["no scheme", "secret-value@localhost/postgres"],
      ["a socket path", "/var/run/secret-value postgres"],
    ])("never stops the pool over a connection string with %s", (_shape, url) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(() => reportUnverifiedTls(url, production)).not.toThrow();
      expect(error).toHaveBeenCalledExactlyOnceWith(
        "Database TLS could not be checked in production: the connection string is not a valid URL.");
      error.mockClear();
      reportUnverifiedTls(url, { VERCEL_ENV: "preview" });
      expect(error).not.toHaveBeenCalled();
    });
  });

  it("handles idle connection failures without an uncaught pool error", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const pool = createDbPool(dbPoolConfig(local, {}));
    pool.emit("error", new Error("sensitive connection detail"));
    expect(log).toHaveBeenCalledExactlyOnceWith("Database pool discarded an idle connection");
    expect(error).not.toHaveBeenCalled();
    await pool.end();
  });

  it("releases a checked-out client when BEGIN fails before Drizzle's guard", async () => {
    const release = vi.fn();
    const query = vi.fn().mockRejectedValue(new Error("BEGIN disconnected"));
    const client = Object.assign(new EventEmitter(), { query, release });
    const pool = { connect: vi.fn().mockResolvedValue(client) } as unknown as Pool;
    const work = vi.fn();
    await expect(createDatabase(pool).transaction(work)).rejects.toThrow();
    expect(work).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledExactlyOnceWith(true);
    expect(client.listenerCount("error")).toBe(0);
  });
});
