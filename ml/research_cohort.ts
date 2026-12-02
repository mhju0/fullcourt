/** Project the site's actual SQL eligibility and rest rules onto offline game rows. */
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { PgDialect } from "drizzle-orm/pg-core";
import { publishableGames } from "../src/lib/db/queries";
import { formatEasternDateKey } from "../src/lib/nba-season";
import { classifyRestAdvantage, GAP_RANGES, inGapRange, isCalledSide } from "../src/lib/rest-advantage-evidence";

const predicate = publishableGames();
if (!predicate) throw new Error("Missing eligibility predicate");
const { sql, params } = new PgDialect().sqlToQuery(predicate);
const bindings: string[] = [];
const where = sql.replace(/\$(\d+)/g, (_, index) => {
  bindings.push(String(params[Number(index) - 1]));
  return "?";
});
const db = new DatabaseSync(":memory:");
const query = db.prepare(`SELECT ${where} AS eligible FROM (SELECT ? AS game_type, ? AS season, ? AS date) AS games`);
const rows = readFileSync(0, "utf8").trim().split("\n").map(line => {
  const [id, type, season, date, hs, as, neutral, instant] = line.split("\t");
  const et = instant ? formatEasternDateKey(new Date(instant)) : date;
  const { differential, advantageTeam } = classifyRestAdvantage(Number(hs), Number(as));
  const eligible = query.get(...bindings, type, season, date)?.eligible;
  const band = GAP_RANGES.find(range => inGapRange(differential, range))?.key ?? "none";
  return [id, eligible, Number(isCalledSide(advantageTeam, neutral === "1")), differential, band, et].join("\t");
});
db.close();
process.stdout.write(rows.join("\n"));
