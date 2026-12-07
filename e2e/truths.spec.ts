import { expect, type Page, test } from "@playwright/test"

import { ROUTES } from "./fixtures/routes"
import { expectKnown, open } from "./fixtures/shell"

/**
 * The product truths, on every route (ADR 0017, PR_PLAN guardrails):
 *
 * - no picks, win probabilities, odds or betting words;
 * - no rate read against 50% or a coin flip: rates read against home court;
 * - no raw "NaN", "undefined" or "null" where a value is missing;
 * - in the 2.0 screens, a missing value shows "—" with "Not measured", never 0; every rate
 *   carries its count; and the teal mark only goes to the rested team at home with a gap of 3
 *   or more (isCalledSide() and restEdgeSize()), never to a road team or a small gap.
 *
 * The last three read the markup contract the 2.0 screens render, so they hold as each screen
 * lands (PRs 5 to 13):
 *
 *   <… data-fc-missing>          a missing value: its text is "—" plus "Not measured"
 *   <… data-fc-rate data-fc-n="N"> a rate: N is the count it was measured on, a whole number > 0
 *   <… data-fc-mark="called" data-fc-venue="home|road|neutral" data-fc-gap="small|medium|large">
 */

const FORECAST =
  /\b(win probability|win probabilities|chance to win|odds of|odds are|% to win|% chance|favorite to win|favou?red to win|pick:|our picks?\b|projected winner|best bet|moneyline|point spread|parlay|sportsbook|lock of the)/gi
const AGAINST_HALF = /\b(against|versus|vs\.?|than|over|above|below|from)\s+(a\s+)?(coin[- ]?flip|50(\.0)?\s?%|50 of 100)/gi
const RAW_MISSING = /\b(NaN|undefined|Infinity)\b|:\s*null\b|\bnull%/g

async function visibleText(page: Page) {
  return page.evaluate(() => document.body.innerText)
}

for (const route of ROUTES) {
  test.describe(route.path, () => {
    test("no picks, probabilities, odds or betting words", async ({ page }) => {
      expectKnown(route, "no-forecast-words")
      await open(page, route.path)
      const text = await visibleText(page)
      expect([...new Set(text.match(FORECAST) ?? [])]).toEqual([])
    })

    test("no rate read against 50% and no raw missing value", async ({ page }) => {
      await open(page, route.path)
      const text = await visibleText(page)
      expect([...new Set(text.match(AGAINST_HALF) ?? [])], "read against 50%").toEqual([])
      expect([...new Set(text.match(RAW_MISSING) ?? [])], "raw missing value").toEqual([])
    })

    test("missing values, rates and marks keep the 2.0 contract", async ({ page }) => {
      await open(page, route.path)
      const problems = await page.evaluate(() => {
        const out: string[] = []
        for (const el of document.querySelectorAll<HTMLElement>("[data-fc-missing]")) {
          const text = el.textContent ?? ""
          if (!text.includes("—") || !/Not measured/.test(text) || /\b0\b/.test(text)) out.push(`missing value reads "${text.trim()}"`)
        }
        for (const el of document.querySelectorAll<HTMLElement>("[data-fc-rate]")) {
          const n = Number(el.dataset.fcN)
          if (!Number.isInteger(n) || n <= 0) out.push(`rate "${el.textContent?.trim()}" has no count`)
        }
        for (const el of document.querySelectorAll<HTMLElement>('[data-fc-mark="called"]')) {
          const { fcVenue, fcGap } = el.dataset
          if (fcVenue !== "home" || !(fcGap === "medium" || fcGap === "large")) {
            out.push(`teal mark on a ${fcVenue ?? "?"} team with a ${fcGap ?? "?"} gap`)
          }
        }
        return out
      })
      expect(problems, problems.join("\n")).toEqual([])
    })
  })
}

test("the forecast check catches what it is meant to", () => {
  // A guard on the guard: these must match, or the route checks above prove nothing.
  for (const phrase of ["Win probability 62%", "our pick: BOS", "62% chance", "odds of winning", "favored to win"]) {
    expect(phrase.match(FORECAST), phrase).not.toBeNull()
    FORECAST.lastIndex = 0
  }
  for (const phrase of ["Rested home teams won 64 of 100, against 60 for any home team", "Pick a date"]) {
    expect(phrase.match(FORECAST), phrase).toBeNull()
  }
  expect("won more often than a coin flip".match(AGAINST_HALF)).not.toBeNull()
  expect("above 50%".match(AGAINST_HALF)).not.toBeNull()
})
