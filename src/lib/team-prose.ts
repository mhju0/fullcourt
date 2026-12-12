type Team = { abbreviation: string; city: string; name: string }
type Style = "place" | "nickname" | "full"

export function subject(team: Team, style: Style = "place") {
  if (style === "place" && ["LAC", "LAL"].includes(team.abbreviation)) style = "nickname"
  const plural = style !== "place"
  const nickname = team.name === "Mavericks" ? "Mavs" : team.name
  const label = style === "full" ? team.city + " " + team.name : plural ? nickname : team.city
  const lead = plural ? "The " + label : label
  return {
    lead, object: plural ? "the " + label : label,
    possessive: lead + (plural && label.endsWith("s") ? "’" : "’s"),
    be: plural ? "are" : "is", past: plural ? "were" : "was",
    have: plural ? "have" : "has", own: plural ? "their" : "its",
    verb: (base: string) => plural ? base : base + "s",
  }
}

/** Choose the register once for the whole matchup, including its supporting sentences. */
export function teamPair(a: Team, b: Team, style: Style = "place") {
  if (style === "place" && ((a.city === b.city && a.abbreviation !== b.abbreviation) || [a, b].some(t => ["LAC", "LAL"].includes(t.abbreviation)))) style = "nickname"
  if (style === "nickname" && a.name === b.name && a.abbreviation !== b.abbreviation) style = "full"
  return [subject(a, style), subject(b, style)] as const
}

export function restComparison(a: Team, b: Team, tense: "past" | "present" | "future", degree = "more rested") {
  const [first, second] = teamPair(a, b)
  const verb = tense === "past" ? first.past : tense === "future" ? "will be" : first.be
  return `${first.lead} ${verb} ${degree} than ${second.object}.`
}
