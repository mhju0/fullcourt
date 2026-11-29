// `tsc --noEmit` on tsconfig.json, minus git worktrees nested in the repo folder.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { worktreeFreeTsconfig } from "./nested-worktrees.mjs";

const root = path.resolve(import.meta.dirname, "..");
const tsc = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
const args = [tsc, "--noEmit", "--incremental", "false"];
const config = worktreeFreeTsconfig(root);
if (config) args.push("-p", config);
const run = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
process.exit(run.status ?? 1);
