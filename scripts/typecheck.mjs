// `tsc --noEmit` on tsconfig.json, minus git worktrees nested in the repo folder.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { worktreeFreeTsconfig } from "./nested-worktrees.mjs";

const root = path.resolve(import.meta.dirname, "..");
const args = ["--noEmit", "--incremental", "false"];
const config = worktreeFreeTsconfig(root);
if (config) args.push("-p", config);
const run = spawnSync(path.join(root, "node_modules", ".bin", "tsc"), args, { cwd: root, stdio: "inherit" });
process.exit(run.status ?? 1);
