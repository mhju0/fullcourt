import type { GameResponse } from "@/types"

// Moved unchanged from `src/components/matchup-parts.tsx` when its last screen (Team) was rebuilt.

// ─── Schedule flags ──────────────────────────────────────────────

/**
 * The schedule conditions a game carries, split by the team they describe and with no
 * AWAY/HOME prefix.
 *
 * Every one of these is read off one team's own fatigue record, so on that team's line the
 * prefix says nothing — and it was roughly half of each chip. A pooled `gameFlags()` used to
 * sit beside this and produce the prefixed single strip the retired card drew; it went with the
 * card on 2026-08-11, along with the strip itself.
 *
 * Every flag is scoped per team, home included. A listed host can carry altitude (a neutral
 * site at elevation) and time zones (a neutral site abroad), so neither is away-only. Overtime is per team rather than one game-level flag: the team that
 * played an OT game yesterday is the one paying for it.
 */
export function teamGameFlags(game: GameResponse): { away: string[]; home: string[] } {
  const away: string[] = []
  const home: string[] = []
  if (!game.cupSchedulePending?.away && game.awayFatigue?.isBackToBack) away.push("B2B")
  if (!game.cupSchedulePending?.away && game.awayFatigue?.is3In4) away.push("3IN4")
  if (!game.cupSchedulePending?.away && game.awayFatigue?.is4In6) away.push("4IN6")
  if (!game.cupSchedulePending?.away && game.awayFatigue?.altitudePenalty) away.push("ALT")
  if (!game.cupSchedulePending?.away && game.awayFatigue?.hasTimeZoneDisplacement) away.push("TIME ZONES")
  if (!game.cupSchedulePending?.away && game.awayFatigue?.isOvertimePenalty) away.push("OT")
  if (!game.cupSchedulePending?.home && game.homeFatigue?.isBackToBack) home.push("B2B")
  if (!game.cupSchedulePending?.home && game.homeFatigue?.is3In4) home.push("3IN4")
  if (!game.cupSchedulePending?.home && game.homeFatigue?.is4In6) home.push("4IN6")
  if (!game.cupSchedulePending?.home && game.homeFatigue?.altitudePenalty) home.push("ALT")
  if (!game.cupSchedulePending?.home && game.homeFatigue?.hasTimeZoneDisplacement) home.push("TIME ZONES")
  if (!game.cupSchedulePending?.home && game.homeFatigue?.isOvertimePenalty) home.push("OT")
  return { away, home }
}

/** What each flag chip means, in the words the board guide prints beside it. */
export const FLAG_MEANINGS: Readonly<Record<string, string>> = Object.freeze({
  B2B: "Played the night before",
  "3IN4": "Third game in four nights",
  "4IN6": "Fourth game in six nights",
  ALT: "Playing at a high-altitude arena away from home",
  "TIME ZONES": "Traveled 2+ time zones from home; the model applies a time-zone adjustment",
  OT: "Last game went to overtime",
})

/**
 * Rendered width of one flag chip at TYPE.micro mono: measured 2026-10-15 in Chrome at
 * 10.0px + 6.6px per character ("B2B" 29.8, "TIME ZONES" 76.0, "+1" 23.2), with a 4px gap.
 */
const FLAG_CHIP_BASE_W = 10
const FLAG_CHIP_CHAR_W = 6.6
const FLAG_CHIP_GAP = 4

function flagChipWidth(label: string): number {
  return FLAG_CHIP_BASE_W + FLAG_CHIP_CHAR_W * label.length
}

/**
 * The flags a line can show inline in a strip `stripWidth` wide, at most `maxInline`, keeping
 * room for the `+N` chip that counts the rest. A fixed count overflowed: two long labels plus
 * "+1" needed about 170px in a 104px strip.
 */
export function inlineFlags(
  flags: string[],
  stripWidth: number,
  maxInline: number
): { shown: string[]; hidden: number } {
  const shown: string[] = []
  let used = 0
  for (const flag of flags) {
    if (shown.length === maxInline) break
    const next = used + (shown.length > 0 ? FLAG_CHIP_GAP : 0) + flagChipWidth(flag)
    const remaining = flags.length - shown.length - 1
    const overflow = remaining > 0 ? FLAG_CHIP_GAP + flagChipWidth(`+${remaining}`) : 0
    if (next + overflow > stripWidth) break
    shown.push(flag)
    used = next
  }
  return { shown, hidden: flags.length - shown.length }
}
