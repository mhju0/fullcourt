import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import * as schema from "./schema";

export function dbPoolConfig(url: string, env: Record<string, string | undefined> = process.env): PoolConfig {
  const requested = Number(env.DB_POOL_MAX);
  const ca = env.DATABASE_SSL_CA;
  if (ca && Array.from(new URL(url).searchParams.keys()).some(key => key.startsWith("ssl") || key === "uselibpqcompat")) {
    throw new Error("DATABASE_SSL_CA requires DATABASE_URL without SSL query parameters");
  }
  return {
    connectionString: url,
    ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}),
    max: Number.isSafeInteger(requested) && requested > 0 ? requested : env.VERCEL ? 1 : 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 5_000,
    pipeline: false,
  };
}

/**
 * Why a production connection would not verify the database server's certificate, or null.
 *
 * `pg` verifies when given a CA (`DATABASE_SSL_CA`, above) or when the URL asks for it. A URL
 * with neither connects without TLS, or with TLS that accepts any certificate, and nothing
 * says so. The URL rules are pg-connection-string 2.14's; the reason never quotes the URL.
 */
export function unverifiedTlsReason(url: string, env: Record<string, string | undefined> = process.env): string | null {
  if (env.VERCEL_ENV !== "production" || env.DATABASE_SSL_CA) return null;
  const params = new URL(url).searchParams;
  const mode = params.get("sslmode");
  const hasRootCert = params.has("sslrootcert");
  if (mode !== null) {
    if (mode === "disable") return "sslmode=disable turns TLS off";
    if (params.get("uselibpqcompat") === "true") {
      return mode === "prefer" || (mode === "require" && !hasRootCert)
        ? `sslmode=${mode} with uselibpqcompat accepts any certificate` : null;
    }
    return mode === "no-verify" ? "sslmode=no-verify accepts any certificate" : null;
  }
  if (hasRootCert || params.has("sslcert") || params.has("sslkey")) return null;
  const ssl = params.get("ssl");
  if (ssl === "true" || ssl === "1") return null;
  if (ssl === "no-verify") return "ssl=no-verify accepts any certificate";
  if (ssl === null && params.get("sslnegotiation") === "direct") return null;
  if (ssl === null && ["prefer", "require", "verify-ca", "verify-full"].includes(env.PGSSLMODE ?? "")) return null;
  return "the connection string does not ask for TLS";
}

/**
 * Says so once, where the pool is made. It changes nothing about the connection, so a string
 * `new URL` rejects must not throw here: the driver accepts some of them. The caught error is
 * dropped because it carries the connection string.
 */
export function reportUnverifiedTls(url: string, env: Record<string, string | undefined> = process.env): void {
  let reason: string | null;
  try {
    reason = unverifiedTlsReason(url, env);
  } catch {
    console.error("Database TLS could not be checked in production: the connection string is not a valid URL.");
    return;
  }
  if (reason) console.error(`Database TLS is not verified in production: ${reason}. Set DATABASE_SSL_CA.`);
}

export function createDbPool(config: PoolConfig): Pool {
  const pool = new Pool(config);
  // pg removes failed idle clients itself; an unhandled error would crash the worker.
  // A warning, not an error: a database restart closes idle sockets and no request fails.
  pool.on("error", () => console.warn("Database pool discarded an idle connection"));
  return pool;
}

export function createDatabase(pool: Pool) {
  const instance = drizzle(pool, { schema });
  // Drizzle 0.45.4 starts BEGIN before its release guard. Own checkout through BEGIN failure.
  instance.transaction = async (work, config) => {
    const client = await pool.connect();
    let failed = false;
    const onError = () => { failed = true; };
    client.on("error", onError);
    try {
      return await drizzle(client, { schema }).transaction(work, config);
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      client.release(failed);
      client.removeListener("error", onError);
    }
  };
  return instance;
}
