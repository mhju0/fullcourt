export type ReviewGrade = "IC" | "INC" | "CC" | "CNC" | "Undetectable" | "NCI" | "NCC" | "";
export interface ReviewGame {
  detailUrl?: string;
  id: string;
  canonicalExternalId?: string;
  date: string;
  home: string;
  away: string;
  homeName: string;
  awayName: string;
  missed: number;
  wrong: number;
  ungraded: number;
  categories: Partial<Record<string, number>>;
  source: string;
  sha256: string;
}
export interface ReviewSeason {
  publicationHash?: string;
  season: string;
  refreshedAt: string;
  through: string;
  indexSource: string;
  indexSha256: string;
  missed: number;
  wrong: number;
  categories: Partial<Record<string, number>>;
  games: ReviewGame[];
}
/**
 * A season as the page's first load carries it: totals and a game count, no game list. All
 * seasons' games are ~1.6 MB; the selected season's list comes from /api/officiating/[season].
 */
export type ReviewSeasonSummary = Omit<ReviewSeason, "games"> & { gameCount: number };
export function summarizeSeasons(seasons: readonly ReviewSeason[]): ReviewSeasonSummary[] {
  return seasons.map(({ games, ...summary }) => ({ ...summary, gameCount: games.length }));
}
export const GRADE_LABELS: Record<ReviewGrade, string> = {
  INC: "Missed call",
  IC: "Wrong whistle",
  CC: "Correct call",
  CNC: "Correct non-call",
  "": "Not graded",
  NCC: "Old label, not counted",
  NCI: "Old label, not counted",
  Undetectable: "Could not be judged",
};
export function categoryLabel(category: string) {
  return (
    (
      {
        "Foul: Shooting": "Shooting foul",
        "Turnover: Traveling": "Traveling",
        "Foul: Defense 3 Second": "Defensive 3-sec",
        "Foul: Personal": "Personal foul",
        "Foul: Loose Ball": "Loose-ball foul",
        "Foul: Offensive": "Offensive foul",
        "Turnover: 3 Second Violation": "Offensive 3-sec",
      } as Record<string, string>
    )[category] ?? category
  );
}
export function filterReviews(
  games: ReviewGame[],
  team: string,
  category: string,
) {
  return games.filter(
    (g) =>
      (!team || g.home === team || g.away === team) &&
      (!category || (g.categories[category] ?? 0) > 0),
  );
}
export function reviewUrl(season: string, team = "", category = "", game = "", options: { n?: number; errors?: boolean; hash?: string } = {}) {
  const params = new URLSearchParams({ season });
  if (team) params.set("team", team);
  if (category) params.set("type", category);
  if (game) params.set("game", game);
  if (options.n && options.n > REVIEW_PAGE_SIZE) params.set("n", String(options.n));
  if (options.errors) params.set("plays", "errors");
  return `/officiating?${params}${options.hash ? `#${options.hash}` : ""}`;
}

export const REVIEW_PAGE_SIZE = 50;
export const MIN_REVIEW_ERRORS = 10;
export const MIN_REVIEW_GAMES = 50;
export const PARTIAL_REVIEW_SEASON = "2014-15";
export const REVIEW_RULE_SEASON = "2017-18";

export function reviewGameSeason(id: string) {
  if (!/^002\d{7}$/.test(id)) return null;
  const start = Number(id.slice(3, 5));
  return `20${id.slice(3, 5)}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function reviewPageSize(value: string) {
  const size = Number(value);
  if (!Number.isSafeInteger(size) || size <= 0) return REVIEW_PAGE_SIZE;
  return Math.max(REVIEW_PAGE_SIZE, Math.min(2_000, Math.round(size / REVIEW_PAGE_SIZE) * REVIEW_PAGE_SIZE));
}

export function missedShare({ missed, wrong }: Pick<ReviewGame, "missed" | "wrong">) {
  const errors = missed + wrong;
  return errors >= MIN_REVIEW_ERRORS ? missed / errors * 100 : null;
}

export function reviewTeams(games: readonly ReviewGame[]) {
  const teams = new Map<string, { code: string; name: string; games: number; missed: number; wrong: number }>();
  for (const game of games) {
    for (const [code, name] of [[game.home, game.homeName], [game.away, game.awayName]]) {
      const row = teams.get(code) ?? { code, name, games: 0, missed: 0, wrong: 0 };
      row.games++;
      row.missed += game.missed;
      row.wrong += game.wrong;
      teams.set(code, row);
    }
  }
  return [...teams.values()].sort((a, b) => a.code.localeCompare(b.code));
}

export function reviewTally(missed: number, wrong: number) {
  return `${missed} missed call${missed === 1 ? "" : "s"} and ${wrong} wrong whistle${wrong === 1 ? "" : "s"}`;
}

export const isReviewError = (grade: ReviewGrade) => grade === "IC" || grade === "INC";

export interface ReviewEvent {
  id: string;
  period: string;
  clock: string | null;
  category: string;
  grade: ReviewGrade;
  verdict: string;
  video: string | null;
}
export interface ReviewReport {
  id: string;
  sha256: string;
  crew: string[];
  source: string;
  events: ReviewEvent[];
}

const REVIEW_GRADES: readonly string[] = ["IC", "INC", "CC", "CNC", "Undetectable", "NCI", "NCC", ""];
const isText = (value: unknown): value is string => typeof value === "string";
function isUrl(value: unknown): value is string {
  if (!isText(value)) return false;
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * One game's report as the browser receives it, checked by hand. A schema library here put all
 * of zod (34 KB gzipped) into the page's script for this one check.
 * Unknown keys are dropped; anything else out of shape refuses the whole report.
 */
export function parseReviewReport(value: unknown): ReviewReport {
  const refuse = (): never => { throw new Error("Report unavailable"); };
  if (!isRecord(value) || !isText(value.id) || !isText(value.sha256) || !isUrl(value.source)
    || !Array.isArray(value.crew) || !value.crew.every(isText) || !Array.isArray(value.events)) return refuse();
  const events = value.events.map((event: unknown): ReviewEvent => {
    if (!isRecord(event) || !isText(event.id) || !isText(event.period) || !isText(event.category)
      || !isText(event.verdict) || !(event.clock === null || isText(event.clock))
      || !(event.video === null || isUrl(event.video))
      || !isText(event.grade) || !REVIEW_GRADES.includes(event.grade)) return refuse();
    return {
      id: event.id, period: event.period, clock: event.clock, category: event.category,
      grade: event.grade as ReviewGrade, verdict: event.verdict, video: event.video,
    };
  });
  return { id: value.id, sha256: value.sha256, crew: [...value.crew], source: value.source, events };
}

export async function fetchReviewReport(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Report unavailable");
  return parseReviewReport(await response.json());
}
