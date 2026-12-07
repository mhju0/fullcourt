import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { nestedWorktrees } from "./scripts/nested-worktrees.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "playwright-smoke-report/**",
    "test-results/**",
    ".venv/**",
    // Python virtualenv for the data pipeline + ml/ scripts — some deps (e.g.
    // scikit-learn's HTML-repr widget) ship stray .js files ESLint would otherwise scan.
    "venv/**",
    "scripts/venv/**",
    "ml/.venv/**",
    // Local audit output, gitignored: saved page bundles that are not source.
    "docs/audit/**",
    // Committed reports: capture scripts that produced their screenshots, kept as a record.
    "docs/reports/**",
    // Local worktrees, archives and scratch, gitignored (AGENTS.md).
    ".local/**",
    ".scratch/**",
    // The redesign prototype, kept as a reference for the port: static browser scripts, not app code.
    "docs/redesign/prototype/**",
    // Git worktrees checked out anywhere else inside the repo folder, found at run time.
    ...nestedWorktrees().map((dir) => `${dir.replace(/[\\*?[\]{}()!+@]/g, "\\$&")}/**`),
  ]),
]);

export default eslintConfig;
