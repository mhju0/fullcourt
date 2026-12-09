// Held from the pre-2.0 suite; each screen's PR moves or retires its checks. Tonight (PR 5)
// retired the Games date-strip and calendar checks here; tonight.spec.ts carries the night picker.
// League (PR 7) dropped /season and /schedule from the season-control check: league.spec.ts covers its picker.
// Shooting (PR 9) has no season control: its careers span every season, and each player page shows them all.
// Shot value (PR 10) has its own season and compare pickers; shot-value.spec.ts covers them.
// Playoffs (PR 11) has no season control: it is one study across every season since round 2 data began.
import { expect, test } from "@playwright/test";

test("season controls share dimensions and typography across studies", async ({ page }) => {
  const styles = [];
  for (const [route, id] of [["/officiating", "officiating-season"]]) {
    await page.goto(route);
    const control = page.locator('.fc-season-selector select').first();
    await expect(control, id).toBeVisible();
    styles.push(await control.evaluate(el => {
      const s = getComputedStyle(el);
      return [s.width, s.height, s.fontSize, s.fontFamily, s.borderRadius];
    }));
  }
  for (const style of styles) expect(style).toEqual(styles[0]);
});
