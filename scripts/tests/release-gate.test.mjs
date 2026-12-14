import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const workflow = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8");
const aggregate = workflow.slice(workflow.indexOf("\n  verify:\n"));
const root = new URL("../../", import.meta.url);

test("required verify waits for every gate and runs after non-success results", () => {
  assert.match(aggregate, /needs: \[checks, build, browser, postgres\]/);
  assert.match(aggregate, /if: always\(\)/);
  assert.doesNotMatch(aggregate, /continue-on-error/);
  assert.doesNotMatch(workflow, /secrets\./);
});

test("aggregate shell refuses failed, cancelled, skipped and missing results", () => {
  const body = aggregate.split("        run: |\n")[1];
  assert.ok(body, "required aggregate shell exists");
  const script = body.split("\n").map(line => line.slice(10)).join("\n");
  const states = ["success", "failure", "cancelled", "skipped", ""];
  const names = ["CHECKS_RESULT", "BUILD_RESULT", "BROWSER_RESULT", "POSTGRES_RESULT"];
  let cases = [[]];
  for (let gate = 0; gate < names.length; gate += 1) cases = cases.flatMap(prefix => states.map(state => [...prefix, state]));
  assert.equal(cases.length, states.length ** names.length);
  for (const values of cases) {
    const env = { ...process.env, ...Object.fromEntries(names.map((name, index) => [name, values[index]])) };
    const result = spawnSync("bash", ["-c", script], { env, encoding: "utf8", timeout: 2_000 });
    assert.ifError(result.error);
    assert.equal(result.status === 0, values.every(state => state === "success"),
      JSON.stringify({ values, output: result.stdout, error: result.stderr }));
  }
});

test("browser gate tests the build job's artifact, and the build job uploads it", () => {
  const build = workflow.split("\n  build:\n")[1]?.split("\n  browser:\n")[0];
  const browser = workflow.split("\n  browser:\n")[1]?.split("\n  postgres:\n")[0];
  assert.ok(build && browser, "build and browser jobs exist");
  assert.match(browser, /^    needs: build$/m);
  assert.match(build, /run: scripts\/check\.sh --part build/);
  assert.match(build, /name: release-build/);
  assert.match(browser, /name: release-build/);
  assert.match(workflow, /run: scripts\/check\.sh --part checks/);
  assert.match(browser, /run: scripts\/check\.sh --part browser/);
});

// Runs check.sh against stub commands that only record their arguments.
function gateCommands(...args) {
  const dir = mkdtempSync(path.join(tmpdir(), "gate-"));
  try {
    const log = path.join(dir, "calls.log");
    for (const tool of ["pnpm", "git", "node", "python"]) {
      const file = path.join(dir, tool);
      writeFileSync(file, `#!/bin/sh\necho "${tool} $*" >> "${log}"\n`);
      chmodSync(file, 0o755);
    }
    const result = spawnSync("sh", ["scripts/check.sh", ...args], {
      cwd: root, encoding: "utf8", timeout: 10_000,
      env: { ...process.env, HOME: dir, PATH: `${dir}:/usr/bin:/bin` },
    });
    assert.ifError(result.error);
    let calls = [];
    try { calls = readFileSync(log, "utf8").trim().split("\n").filter(Boolean); } catch { /* no calls */ }
    return { status: result.status, stdout: result.stdout, calls };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("CI's checks, build and browser parts together run exactly the full gate", () => {
  const full = gateCommands();
  assert.equal(full.status, 0, full.stdout);
  assert.match(full.stdout, /GATE: PASS/);
  assert.ok(full.calls.includes("pnpm build"), "full gate builds");
  const parts = ["checks", "build", "browser"].map(part => gateCommands("--part", part));
  for (const part of parts) assert.equal(part.status, 0, part.stdout);
  assert.deepEqual(parts.flatMap(part => part.calls).sort(), [...full.calls].sort());
  assert.ok(!parts[0].calls.includes("pnpm build"), "checks part leaves the build to its own job");
  assert.deepEqual(parts[1].calls, ["pnpm build"]);
});

test("parts without --fast checks fail instead of passing having run nothing", () => {
  for (const part of ["build", "browser"]) {
    const result = gateCommands("--fast", "--part", part);
    assert.equal(result.status, 2, part);
    assert.deepEqual(result.calls, [], part);
    assert.doesNotMatch(result.stdout, /GATE: PASS/, part);
  }
});


test("Node-only workflow jobs do not require an uninstalled package manager cache", () => {
  const directory = new URL("../../.github/workflows/", import.meta.url);
  let nodeOnlyJobs = 0;
  for (const filename of readdirSync(directory).filter(name => /\.ya?ml$/.test(name))) {
    const text = readFileSync(new URL(filename, directory), "utf8");
    const jobs = text.slice(text.indexOf("\njobs:\n") + 7).split(/(?=^  [A-Za-z][\w-]*:\s*$)/m);
    for (const job of jobs) {
      const setup = job.indexOf("actions/setup-node@");
      if (setup < 0 || job.slice(0, setup).includes("pnpm/action-setup@")) continue;
      nodeOnlyJobs += 1;
      const name = job.match(/^  ([\w-]+):/)?.[1];
      assert.match(job, /package-manager-cache: false/, `${filename}/${name}: setup-node auto-cache must not require absent pnpm`);
      assert.doesNotMatch(job, /^\s+cache:\s*["']?(?:pnpm|npm|yarn)/m);
    }
  }
  assert.ok(nodeOnlyJobs >= 2, "scan covers monitor and provider probe jobs");
});

test("browser gate installs only the headless shell used by every smoke project", () => {
  const browser = workflow.split("\n  browser:\n")[1]?.split("\n  postgres:\n")[0];
  assert.ok(browser, "browser gate exists");
  assert.match(browser, /run: pnpm exec playwright install --with-deps --only-shell chromium/);
  const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", `
    const imported = await import('./playwright.smoke.config.ts');
    const config = imported.default?.default ?? imported.default;
    console.log(JSON.stringify(config));
  `], { cwd: root, encoding: "utf8", timeout: 10_000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const config = JSON.parse(result.stdout);
  assert.ok(config.projects?.length, "smoke projects exist");
  for (const project of config.projects) {
    const use = { ...config.use, ...project.use };
    assert.equal(use.browserName, "chromium", project.name);
    assert.notEqual(use.headless, false, project.name);
    assert.equal(use.channel, undefined, project.name);
    assert.equal(use.launchOptions?.channel, undefined, project.name);
    assert.equal(use.launchOptions?.executablePath, undefined, project.name);
    assert.notEqual(use.launchOptions?.headless, false, project.name);
    assert.equal(use.connectOptions, undefined, project.name);
  }
});

test("workflow actions stay SHA-pinned and all jobs discard checkout credentials", () => {
  const directory = new URL("../../.github/workflows/", import.meta.url);
  const writers = new Set(["season-publications.yml/publish", "officiating-refresh.yml/propose"]);
  const pins = new Map();
  const seenWriters = new Set();
  for (const filename of readdirSync(directory).filter(name => /\.ya?ml$/.test(name))) {
    const text = readFileSync(new URL(filename, directory), "utf8");
    for (const [, action, ref] of text.matchAll(/^\s+(?:- )?uses: ([\w-]+\/[\w-]+)@([^\s#]+)/gm)) {
      assert.match(ref, /^[0-9a-f]{40}$/, `${filename}: ${action} must use an immutable commit`);
      if (pins.has(action)) assert.equal(ref, pins.get(action), `${action}: update every workflow together`);
      pins.set(action, ref);
    }
    const jobs = text.slice(text.indexOf("\njobs:\n") + 7).split(/(?=^  [A-Za-z][\w-]*:\s*$)/m);
    for (const job of jobs) {
      const name = job.match(/^  ([\w-]+):/)?.[1];
      const identity = `${filename}/${name}`;
      const checkoutIndex = job.indexOf("uses: actions/checkout@");
      if (checkoutIndex < 0) continue;
      const checkout = job.slice(checkoutIndex).split(/\n      - /)[0];
      assert.match(checkout, /persist-credentials: false/, identity);
      if (job.includes("secrets.DATABASE_URL")) {
        assert.match(job, /^    if: github.ref == 'refs\/heads\/main'$/m, identity);
      }
      if (writers.has(identity)) {
        seenWriters.add(identity);
        assert.match(job, /contents: write/, identity);
        assert.match(job, /GH_TOKEN: \$\{\{ github.token \}\}/, identity);
        assert.ok(job.includes("!gh auth git-credential"), identity);
        assert.ok(job.indexOf("GH_TOKEN:") > job.lastIndexOf("pnpm install"), identity);
      } else {
        assert.doesNotMatch(job, /contents: write/, identity);
      }
    }
  }
  assert.deepEqual(seenWriters, writers, "only the two data publishers request write access");
  assert.ok(pins.size >= 6, "scan covers every action in the current workflows");
});

test("every Python test file sits in a directory the gate discovers", () => {
  const gate = readFileSync(new URL("../check.sh", import.meta.url), "utf8");
  const roots = [...gate.matchAll(/unittest discover -s (\S+) -p 'test_\*\.py'/g)].map(match => match[1]);
  const listed = spawnSync("git", ["ls-files", "*test_*.py"], { cwd: root, encoding: "utf8" });
  assert.equal(listed.status, 0, listed.stderr);
  const files = listed.stdout.split("\n").filter(file => /(^|\/)test_[^/]*\.py$/.test(file))
    .filter(file => !file.startsWith("docs/") && !file.startsWith("fatigue-shooting-qa/"));
  assert.ok(files.length > 0);
  for (const file of files) {
    assert.ok(roots.includes(path.dirname(file)), `${file} is never run by scripts/check.sh`);
  }
});

test("every service container image is pinned by digest", () => {
  const images = [...readdirSync(new URL("../../.github/workflows/", import.meta.url))]
    .flatMap(file => [...readFileSync(new URL(`../../.github/workflows/${file}`, import.meta.url), "utf8")
      .matchAll(/^\s+image:\s*(\S+)/gm)].map(match => `${file}: ${match[1]}`));
  assert.ok(images.length > 0, "the PostgreSQL service image exists");
  for (const image of images) assert.match(image, /@sha256:[0-9a-f]{64}$/, image);
});
