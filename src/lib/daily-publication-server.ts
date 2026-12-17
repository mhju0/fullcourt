import { createHash } from "node:crypto";
import {
  DAILY_PUBLICATION_BASE, DAILY_DATASETS, MAX_PUBLICATION_BYTES, dailyManifestSchema,
  type DailyDataset, type DailyDatasetResult, type DailyManifest,
} from "@/lib/daily-publication";

async function limitedBody(response: Response, limit: number): Promise<Uint8Array> {
  if (!response.ok || !response.body) throw new Error("Publication unavailable");
  const advertised = Number(response.headers.get("content-length"));
  if (Number.isFinite(advertised) && advertised > limit) throw new Error("Publication too large");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) throw new Error("Publication too large");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result;
}
async function readPath(path: string, limit: number) {
  const response = await fetch(`${DAILY_PUBLICATION_BASE}${path}`, {
    signal: AbortSignal.timeout(8_000), cache: "force-cache", next: { revalidate: 300 },
    redirect: "error",
  });
  return limitedBody(response, limit);
}

/**
 * A pinned read names its blob by hash, so the caller chooses the address this server fetches:
 * any 64 hex characters reached the publication host, one outbound request each.
 *
 * A hash this instance has seen in a manifest or has verified is always read. The rest share
 * a budget per instance; past it, the manifest is consulted at most once a minute and only a
 * hash it lists is fetched. A tab pinned to a superseded publication still loads within the
 * budget, which is why the manifest alone is not the allowlist.
 */
export const PINNED_UNLISTED_LIMIT = 20;
const PINNED_WINDOW_MS = 60_000;
const KNOWN_HASH_LIMIT = 256;
const knownHashes = new Set<string>();
let budgetWindowStart = Number.NEGATIVE_INFINITY;
let budgetSpent = 0;
let manifestReadAt = Number.NEGATIVE_INFINITY;
let manifestCheck: Promise<unknown> | undefined;

function remember(name: DailyDataset, hash: string): void {
  const key = `${name}:${hash}`;
  knownHashes.delete(key);
  knownHashes.add(key);
  if (knownHashes.size > KNOWN_HASH_LIMIT) knownHashes.delete(knownHashes.values().next().value!);
}
/** Null when the manifest is dated in the future. Every hash it lists becomes known. */
async function readManifest(): Promise<DailyManifest | null> {
  const raw = await readPath("manifest.json", 32_768);
  const manifest = dailyManifestSchema.parse(JSON.parse(new TextDecoder().decode(raw)));
  if (Date.parse(manifest.updatedAt) > Date.now() + 300_000) return null;
  manifestReadAt = Date.now();
  for (const name of DAILY_DATASETS) {
    for (const entry of [manifest.datasets[name], ...Object.values(manifest.history?.[name] ?? {})]) {
      if (entry) remember(name, entry.sha256);
    }
  }
  return manifest;
}
async function mayReadPinned(name: DailyDataset, hash: string): Promise<boolean> {
  const key = `${name}:${hash}`;
  if (knownHashes.has(key)) return true;
  const now = Date.now();
  if (now - budgetWindowStart >= PINNED_WINDOW_MS) { budgetWindowStart = now; budgetSpent = 0; }
  if (budgetSpent < PINNED_UNLISTED_LIMIT) { budgetSpent += 1; return true; }
  if (now - manifestReadAt >= PINNED_WINDOW_MS) {
    manifestReadAt = now;
    manifestCheck = readManifest().catch(() => null);
  }
  // Callers that arrive during the read wait for it, so a listed hash is not refused meanwhile.
  await manifestCheck;
  return knownHashes.has(key);
}
/** Tests only: the budget and the known hashes are per-instance state. */
export function resetPinnedReadBudget(): void {
  knownHashes.clear();
  budgetWindowStart = Number.NEGATIVE_INFINITY;
  budgetSpent = 0;
  manifestReadAt = Number.NEGATIVE_INFINITY;
  manifestCheck = undefined;
}

/** The manifest points to append-only blobs; an older cached manifest remains coherent. */
export async function readDailyDataset(name: DailyDataset, pinnedHash?: string): Promise<DailyDatasetResult> {
  const fallback: DailyDatasetResult = { data: null, hash: null, checkedAt: null, publishedAt: null, status: "bundled" };
  if (!DAILY_DATASETS.includes(name)) return fallback;
  try {
    if (pinnedHash) {
      if (!/^[a-f0-9]{64}$/.test(pinnedHash)) return fallback;
      if (!await mayReadPinned(name, pinnedHash)) return fallback;
      const bytes = await readPath(`blobs/${name}-${pinnedHash}.json`, MAX_PUBLICATION_BYTES);
      if (createHash("sha256").update(bytes).digest("hex") !== pinnedHash) return fallback;
      remember(name, pinnedHash);
      return { ...fallback, data: JSON.parse(new TextDecoder().decode(bytes)), hash: pinnedHash, status: "published" };
    }
    const manifest = await readManifest();
    if (!manifest) return fallback;
    const entry = manifest.datasets[name];
    const state = manifest.checks[name];
    const status = state?.status ?? (entry ? "published" : "unavailable");
    const result: DailyDatasetResult = { ...fallback, season: entry?.season, checkedAt: state?.checkedAt ?? null, publishedAt: entry?.generatedAt ?? null, status };
    if (!entry) return result;
    const bytes = await readPath(entry.path, entry.bytes);
    if (bytes.byteLength !== entry.bytes || createHash("sha256").update(bytes).digest("hex") !== entry.sha256) return { ...result, status: "failed" };
    return { ...result, data: JSON.parse(new TextDecoder().decode(bytes)), hash: entry.sha256 };
  } catch {
    return { ...fallback, status: "failed" };
  }
}

/** Season references survive rollover; each archived blob is verified independently. */
export async function readDailyDatasetHistory(name: DailyDataset): Promise<DailyDatasetResult[]> {
  const failed: DailyDatasetResult = { data: null, hash: null, checkedAt: null, publishedAt: null, status: "failed" };
  if (!DAILY_DATASETS.includes(name)) return [failed];
  try {
    const manifest = await readManifest();
    if (!manifest) return [failed];
    const entries = new Map(Object.values(manifest.history?.[name] ?? {}).map((entry) => [entry.sha256, entry]));
    const latest = manifest.datasets[name];
    if (latest) entries.set(latest.sha256, latest);
    const state = manifest.checks[name];
    if (!entries.size) return [{ ...failed, checkedAt: state?.checkedAt ?? null, status: state?.status ?? "unavailable" }];
    return Promise.all([...entries.values()].sort((a, b) => (a.season ?? a.generatedAt).localeCompare(b.season ?? b.generatedAt)).map(async (entry) => {
      let result: DailyDatasetResult = failed;
      try {
        const bytes = await readPath(entry.path, entry.bytes);
        if (bytes.byteLength === entry.bytes && createHash("sha256").update(bytes).digest("hex") === entry.sha256) {
          result = { ...failed, data: JSON.parse(new TextDecoder().decode(bytes)), hash: entry.sha256, status: "published" };
        }
      } catch { /* A broken archive entry does not hide a different valid season. */ }
      return { ...result, season: entry.season, publishedAt: entry.generatedAt,
        checkedAt: entry.sha256 === latest?.sha256 ? state?.checkedAt ?? null : null,
        status: result.data === null ? "failed" : entry.sha256 === latest?.sha256 ? state?.status ?? "published" : "published",
      } as DailyDatasetResult;
    }));
  } catch { return [failed]; }
}
