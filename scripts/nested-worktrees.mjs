// Git worktrees checked out inside this repo folder (outside `.local/`, which is ignored anyway).
// ESLint, `pnpm typecheck` and `next build` skip them: a nested worktree is a second copy of the
// source, so scanning it reports its errors and duplicate declarations as if they were ours.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const repoRoot = path.resolve(import.meta.dirname, "..");

/** Paths relative to `root`, e.g. ["fatigue-shooting-qa"]. Empty when git is unavailable. */
export function nestedWorktrees(root = repoRoot) {
  let out;
  try {
    out = execFileSync("git", ["-C", root, "worktree", "list", "--porcelain", "-z"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return [];
  }
  return out
    .split("\0")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => path.relative(root, line.slice("worktree ".length)))
    .map((rel) => rel.split(path.sep).join("/"))
    .filter((rel) => rel && rel !== ".." && !rel.startsWith("../") && !path.isAbsolute(rel))
    .filter((rel) => rel !== ".local" && !rel.startsWith(".local/"));
}

/**
 * tsconfig.json cannot list worktrees found at run time. When there are any, write a config that
 * extends tsconfig.json with them added to `exclude` and return its path relative to `root`;
 * otherwise return null, so CI and Vercel keep using tsconfig.json itself.
 */
export function worktreeFreeTsconfig(root = repoRoot) {
  const nested = nestedWorktrees(root);
  if (nested.length === 0) return null;
  const wildcardPath = nested.find((dir) => /[*?]/.test(dir));
  if (wildcardPath) {
    throw new Error(`TypeScript cannot exclude ${JSON.stringify(wildcardPath)} literally. Keep worktrees under .local/worktrees/.`);
  }
  const base = ts.readConfigFile(path.join(root, "tsconfig.json"), ts.sys.readFile);
  if (base.error) throw new Error(ts.flattenDiagnosticMessageText(base.error.messageText, "\n"));
  const dir = path.join(root, "node_modules", ".cache", "fullcourt-typecheck");
  fs.mkdirSync(dir, { recursive: true });
  const rel = (p) => path.relative(dir, path.join(root, p)).split(path.sep).join("/");
  const config = path.join(dir, "tsconfig.json");
  fs.writeFileSync(
    config,
    JSON.stringify({ extends: rel("tsconfig.json"), exclude: [...(base.config.exclude ?? []), ...nested].map(rel) }),
  );
  console.error(`typescript: skipping nested worktrees: ${nested.join(", ")}`);
  return path.relative(root, config).split(path.sep).join("/");
}
