// Check local Markdown and HTML image targets in tracked documentation.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
// These frozen documents describe implementations that were retired in FullCourt 2.0.
const retiredHistoricalTargets = new Map([
  ["docs/archive/PLAYOFF_PREDICTOR_DESIGN.md:src/app/behind-the-data/playoff-predictions/page.tsx", "src/app/behind-the-data/playoffs/page.tsx"],
  ["docs/research/2026-09-06-referee-fan-questions.md:src/components/referee-style-content.tsx", "src/components/methods/referee-archive.tsx"],
]);
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { encoding: "utf8" }).split("\0");
let failures = 0;
for (const file of new Set(files.filter(file => file.endsWith(".md") && existsSync(file)))) {
  const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");
  const matches = [...text.matchAll(/\]\(([^\s)]+)(?:\s+"[^"]*")?\)|<img\b[^>]*\bsrc="([^"]+)"/g)];
  for (const match of matches) {
    const target = match[1] ?? match[2];
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(target)) continue;
    const pathname = decodeURIComponent(target.split(/[?#]/)[0]);
    if (!pathname) continue;
    const resolved = path.resolve(target.startsWith("/") ? root : path.dirname(file), pathname.replace(/^\//, ""));
    if (existsSync(resolved)) continue;
    const successor = retiredHistoricalTargets.get(`${file}:${path.relative(root, resolved).split(path.sep).join("/")}`);
    if (successor && existsSync(path.resolve(root, successor))) continue;
    console.error(`${file}: missing ${target}`);
    failures++;
  }
}
if (failures) process.exitCode = 1;
else console.log("Local documentation targets resolve.");
