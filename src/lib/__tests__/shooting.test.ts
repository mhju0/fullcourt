import { describe, expect, it } from "vitest"

import real from "../../../public/data/player-rest.json"
import { buildRows, type PlayerRestPayload } from "@/lib/player-rest"
import {
  careerKind, currentSeason, filterParams, findPlayer, franchises, groupEfg, groupGap, indexShooting, leagueSeasons,
  normalCdf, PAGE_SIZE, readFilters, runFilters, seasonCounts, seasonItems, seasonKind, shootingPlayers, signed, span,
  teamCodes, zBins,
} from "@/lib/shooting"

const payload = real as unknown as PlayerRestPayload

// [player, year, team, age, games, fga, efg, nrFga, nrEfg, rFga, rEfg, num, nrNum, rNum, m2, nrM2, rM2]
const row = (player: number, year: number, team: number, nf: number, nn: number, rf: number, rn: number, games = 60) =>
  [player, year, team, 25, games, nf + rf + 100, 50, nf, nf ? (50 * nn) / nf : 0, rf, rf ? (50 * rn) / rf : 0, nn + rn + 100, nn, rn, 0, 0, 0]

const small: PlayerRestPayload = {
  generated: "2026-10-23",
  names: ["Tony Mitchell", "Tony Mitchell", "Nikola Jokić", "Few Shots"],
  playerIds: ["nba:1", "nba:2", "nba:3", "nba:4"],
  teams: ["DET", "MIL", "DEN", "SEA"],
  pos: ["F", "F", "C", "G"],
  seasons: [
    row(0, 2013, 0, 60, 60, 60, 66),
    row(1, 2013, 1, 60, 54, 60, 54),
    row(2, 2016, 2, 200, 200, 300, 330),
    row(2, 2017, 2, 100, 90, 120, 120),
    row(3, 2007, 3, 19, 20, 70, 70),
  ],
  shrunk: [[2, 3.2, 1.0, 0.41]],
  empiricalBayes: { mean: 0.41, tau: 0, eligiblePlayers: 1, minimumArmFga: 150 },
}

describe("group rates and the gap (O2)", () => {
  it("dashes a group with fewer than 20 shots and its gap", () => {
    expect(groupEfg(10, 19)).toBeNull()
    expect(groupEfg(10, 20)).toBe(25)
    expect(groupGap(10, 19, 30, 60)).toBeNull()
    expect(groupGap(20, 40, 33, 60)).toBeCloseTo(50 * (33 / 60 - 20 / 40), 10)
  })
  it("reads better or worse only past twice the stored error (O3)", () => {
    expect(careerKind(null, 100, 100, 1)).toBe("none")
    expect(careerKind(5, 100, 100, null)).toBe("thin")
    expect(careerKind(5, 49, 100, 1)).toBe("thin")
    expect(careerKind(2, 100, 100, 1)).toBe("flat")
    expect(careerKind(2.01, 100, 100, 1)).toBe("up")
    expect(careerKind(-2.01, 100, 100, 1)).toBe("down")
  })
  it("gives a season only its direction", () => {
    expect(seasonKind(null, false)).toBe("none")
    expect(seasonKind(3, true)).toBe("thin")
    expect(seasonKind(0.1, false)).toBe("up")
    expect(seasonKind(-0.1, false)).toBe("down")
  })
  it("prints signs with a true minus and no negative zero", () => {
    expect(signed(1.26)).toBe("+1.3")
    expect(signed(-0.04)).toBe("−0.0") // signedNumber: the sign follows the raw value
    expect(signed(0)).toBe("0.0")
    expect(signed(-2.5)).toBe("−2.5")
    expect(span(2013, 2013)).toBe("2013-14")
    expect(span(2013, 2015)).toBe("2013-14 to 2015-16")
  })
})

describe("players", () => {
  const index = indexShooting(small)
  const players = shootingPlayers(index)

  it("keys players by the stable id, so two Tony Mitchells stay two players (D-167)", () => {
    const tonies = players.filter((p) => p.name === "Tony Mitchell")
    expect(tonies.map((p) => p.id).sort()).toEqual(["nba:1", "nba:2"])
    expect(findPlayer(index, "nba:2")).toEqual({ kind: "found", player: 1 })
    expect(findPlayer(index, "Tony Mitchell")).toEqual({ kind: "ambiguous", name: "Tony Mitchell", players: [0, 1] })
    expect(findPlayer(index, "nikola jokic")).toEqual({ kind: "found", player: 2 })
    expect(findPlayer(index, "nobody")).toEqual({ kind: "missing", value: "nobody" })
  })
  it("pools a career from every shot and keeps the stored error for the verdict", () => {
    const jokic = players.find((p) => p.id === "nba:3")!
    expect(jokic.noRestFga).toBe(300)
    expect(jokic.restedFga).toBe(420)
    expect(jokic.gap).toBeCloseTo(50 * (450 / 420 - 290 / 300), 10)
    expect(jokic.kind).toBe("up")
    expect(jokic.estimate).toBe(0.41)
    expect(players.find((p) => p.id === "nba:4")!.gap).toBeNull()
    expect(players.find((p) => p.id === "nba:1")!.kind).toBe("thin")
  })
  it("filters, sorts and folds old team codes into franchises", () => {
    expect(franchises("SEA/NJN+")).toEqual(["OKC", "BKN"])
    expect(teamCodes(players)).toEqual(["DEN", "DET", "MIL", "OKC"])
    const all = readFilters(new URLSearchParams("vol=all"), teamCodes(players))
    expect(runFilters(players, all).map((p) => p.id)).toEqual(["nba:3", "nba:1", "nba:2", "nba:4"])
    expect(runFilters(players, { ...all, team: "OKC" }).map((p) => p.id)).toEqual(["nba:4"])
    expect(runFilters(players, { ...all, q: "jokic" }).map((p) => p.id)).toEqual(["nba:3"])
    expect(runFilters(players, { ...all, q: "den" }).map((p) => p.id)).toEqual(["nba:3"])
    // Best leaves out players without a gap and puts small samples after the judged ones.
    expect(runFilters(players, { ...all, sort: "best" }).map((p) => p.id)).toEqual(["nba:3", "nba:1", "nba:2"])
    expect(runFilters(players, readFilters(new URLSearchParams(), [])).map((p) => p.id)).toEqual(["nba:3", "nba:1", "nba:2"])
  })
  it("reads unknown filter values as the defaults and keeps defaults out of the URL", () => {
    const f = readFilters(new URLSearchParams("vol=x&sort=y&pos=z&team=zzz&n=73"), ["BOS"])
    expect(f).toEqual({ q: "", team: "", pos: "", vol: "q", sort: "shots", n: PAGE_SIZE })
    expect(filterParams(f)).toEqual({ q: null, team: null, pos: null, vol: null, sort: null, n: null })
    expect(readFilters(new URLSearchParams("n=100&team=bos"), ["BOS"])).toMatchObject({ n: 100, team: "BOS" })
  })
  it("counts a player's seasons by direction, small samples apart", () => {
    const items = seasonItems(index, 2)
    expect(items.map((i) => i.season)).toEqual(["2016-17", "2017-18"])
    expect(seasonCounts(items)).toEqual({ higher: 2, lower: 0, level: 0, counted: 2, small: 0 })
    expect(seasonCounts(seasonItems(index, 3))).toEqual({ higher: 0, lower: 0, level: 0, counted: 0, small: 0 })
  })
})

describe("the current season", () => {
  it("keeps a publication's rows out of careers and reports the season apart", () => {
    const merged: PlayerRestPayload = {
      ...small,
      overlayYears: [2026],
      publications: { "2026-27": { season: "2026-27", through: "2026-10-22", expectedGames: 16, observedGames: 16, missingGameIds: [] } },
      seasons: [...small.seasons, row(2, 2026, 2, 5, 5, 0, 0, 2)],
    }
    const index = indexShooting(merged)
    const jokic = shootingPlayers(index).find((p) => p.id === "nba:3")!
    expect(jokic.lastYear).toBe(2017)
    expect(jokic.noRestFga).toBe(300)
    expect(seasonItems(index, 2).at(-1)).toMatchObject({ season: "2026-27", current: true, gap: null, kind: "none" })
    expect(currentSeason(index)).toEqual({ season: "2026-27", games: 16, through: "2026-10-22", players: 1, bothGroups: 0 })
    expect(currentSeason(indexShooting(small))).toBeNull()
  })
})

describe("the published export", () => {
  const index = indexShooting(payload)
  const players = shootingPlayers(index)

  it("gives the same career figures as the career view", () => {
    const career = new Map(buildRows(index, { year: "career", minFga: 0, query: "", sort: "fga", dir: -1 }).map((r) => [r.player, r]))
    for (const p of players.slice(0, 400)) {
      const r = career.get(p.player)!
      expect(p.noRestFga).toBe(r.noRestFga)
      expect(p.restedFga).toBe(r.restedFga)
      if (p.gap !== null && r.effect !== null) expect(p.gap).toBeCloseTo(r.effect, 6)
    }
    expect(players.length).toBe(career.size)
    expect(new Set(players.map((p) => p.id)).size).toBe(players.length)
  })
  it("has the league's season averages inside a couple of points", () => {
    const seasons = leagueSeasons(index)
    expect(seasons[0].season).toBe("1996-97")
    for (const s of seasons) {
      expect(s.higher + s.lower + s.same).toBe(s.players)
      expect(Math.abs(s.mean)).toBeLessThan(3)
    }
  })
  it("draws luck's curve over the same number of players", () => {
    const zs = players.filter((p) => p.storedSe).map((p) => p.storedDelta! / p.storedSe!)
    const b = zBins(zs)
    expect(b.observed.reduce((a, n) => a + n, 0)).toBe(zs.length)
    expect(b.expected.reduce((a, n) => a + n, 0)).toBeCloseTo(zs.length, 6)
    expect(normalCdf(0)).toBeCloseTo(0.5, 6)
    expect(b.luck).toBeCloseTo(zs.length * 0.0455, 0)
  })
})
