// `tsc --noEmit` on tsconfig.json, minus git worktrees nested in the repo folder.
// The checker is TypeScript 7, installed as `@typescript/native`. The `typescript` package is the
// TypeScript 6 API that typescript-eslint and the scripts reading the compiler API still need.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { worktreeFreeTsconfig } from "./nested-worktrees.mjs";

const root = path.resolve(import.meta.dirname, "..");
// TypeScript 7 exports only its package.json and API entry points, so the CLI is found beside it.
const tsc = path.join(path.dirname(fileURLToPath(import.meta.resolve("@typescript/native/package.json"))), "lib", "tsc.js");
const args = [tsc, "--noEmit", "--incremental", "false"];
const config = worktreeFreeTsconfig(root);
if (config) args.push("-p", config);
const run = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
process.exit(run.status ?? 1);
