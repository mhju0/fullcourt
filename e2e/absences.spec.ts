/**
 * Absences (/availability, D-175). Ports the intent of availability.spec.ts and the old
 * availability-effect-signs test: the headline number with its disclaimers, each effect signed
 * by the way it moves the margin, one mark per season with gaps kept, each season's figure with
 * its team-game count, the method link, and the page reached through Studies, not a tab.
 */
import { expect, test } from "@playwright/test"

import { open, sidewaysOverflow } from "./fixtures/shell"
import { absenceSeasons } from "../src/lib/absences"
import { AVAILABILITY_EFFECTS, AVAILABILITY_SAMPLE } from "../src/lib/availability-facts"

const seasons = absenceSeasons()

test("the Studies tile opens Absences, which is not a tab", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, "/studies", "light")
  const nav = page.getByRole("navigation", { name: "Main" })
  await expect(nav.getByRole("link", { name: /Absences|Availability/ })).toHaveCount(0)
  await page.getByRole("link", { name: /How big is a missing star/ }).click()
  await expect(page).toHaveURL(/\/availability$/)
  await expect(page).toHaveTitle("Absences · FullCourt")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`A team without its best player finished about ${Math.round(AVAILABILITY_EFFECTS.bestPlayerOut.points)} points worse.`)
  await expect(page.locator(".fc-hero .fc-big")).toContainText(`−${AVAILABILITY_EFFECTS.bestPlayerOut.points.toFixed(1)}`)
  await expect(page.getByText("Not a live injury feed.", { exact: false }).first()).toBeVisible()
  await expect(page.getByText(/not a forecast for any one team/)).toBeVisible()
  await expect(page.getByText("Much of the margin remains unexplained.", { exact: false })).toBeVisible()
  expect(await sidewaysOverflow(page)).toBe(0)
})

test("each effect is signed by the way it moves the margin", async ({ page }) => {
  await open(page, "/availability", "light")
  await expect(page.locator(".fc-hero .fc-vz-n")).toHaveText([
    `−${AVAILABILITY_EFFECTS.bestPlayerOut.points.toFixed(1)} pts`,
    `+${AVAILABILITY_EFFECTS.homeCourt.points.toFixed(1)} pts`,
    `−${AVAILABILITY_EFFECTS.backToBack.points.toFixed(1)} pts`,
  ])
  const row = (k: string) => page.locator(`.fc-hb-row[data-effect="${k}"]`)
  await expect(row("homeCourt")).toHaveAttribute("data-direction", "helps")
  await expect(row("homeCourt").locator(".fc-val")).toHaveText(`+${AVAILABILITY_EFFECTS.homeCourt.points.toFixed(2)} pts`)
  for (const k of ["bestPlayerOut", "backToBack", "visitingAltitude", "priorOvertime"] as const) {
    await expect(row(k)).toHaveAttribute("data-direction", "hurts")
    await expect(row(k).locator(".fc-val")).toHaveText(`−${AVAILABILITY_EFFECTS[k].points.toFixed(2)} pts`)
  }
})

test("one mark per season, gaps kept, every season's figure with its count", async ({ page }) => {
  await open(page, "/availability", "light")
  const plot = page.locator(".fc-sx-plot")
  await expect(plot).toHaveAttribute("aria-label", new RegExp(`from ${seasons[0].label} to ${seasons.at(-1)!.label}`))
  await expect(plot.locator(".fc-sx-dot, .fc-sx-thin, .fc-sx-none")).toHaveCount(seasons.length)
  const table = page.locator("details").filter({ hasText: "Every season's figure" })
  await expect(table.locator("table")).toBeHidden()
  await table.locator("summary").click()
  await expect(table.locator("tbody tr")).toHaveCount(seasons.length)
  const last = seasons.filter((s) => s.kind === "plain").at(-1)!
  const lastRow = table.locator("tbody tr").filter({ has: page.getByRole("rowheader", { name: last.label, exact: true }) })
  await expect(lastRow.locator("[data-fc-rate]")).toHaveAttribute("data-fc-n", String(last.n))
  await expect(lastRow).toContainText(last.n.toLocaleString("en-US"))
  const missing = seasons.find((s) => s.kind === "none")!
  await expect(table.locator("tbody tr").filter({ has: page.getByRole("rowheader", { name: missing.label, exact: true }) })).toContainText("Not measured")
})

test("the method is one link away, and the study's span is stated", async ({ page }) => {
  await open(page, "/availability", "light")
  await expect(page.locator(".fc-sub")).toContainText(`${AVAILABILITY_SAMPLE.firstSeason} to ${AVAILABILITY_SAMPLE.lastSeason}`)
  await page.getByRole("link", { name: "How this was measured" }).click()
  await expect(page).toHaveURL(/\/behind-the-data\/availability$/)
})

test("320 px at 200% text keeps the page on screen in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  for (const theme of ["light", "dark"] as const) {
    await open(page, "/availability", theme)
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" })
    expect(await sidewaysOverflow(page)).toBe(0)
  }
})
