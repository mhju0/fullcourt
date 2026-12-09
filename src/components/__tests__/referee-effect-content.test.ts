import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RefereeArchive } from "@/components/methods/referee-archive";
import RefereeMethodPage from "@/app/behind-the-data/referees/page";
import timing from "@/data/referee-timing.json";
import driftData from "@/data/referee-career-drift.json";
import legends from "@/data/referee-legends.json";

const html = renderToStaticMarkup(createElement(RefereeArchive));
const rows = [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map((match) => match[1]);

describe("referee archive", () => {
  it("puts chance beside every timing and home-away count, including the late-window null", () => {
    const checks = [...Object.values(timing.homeAway), ...Object.values(timing.byQuarter), timing.lateWindow];
    expect(rows).toHaveLength(checks.length + 2);
    for (const [i, check] of checks.entries()) {
      expect(rows[i + 1]).toContain(`<td>${check.observed}</td><td>About ${check.expected}</td>`);
    }
    expect(html).toContain("Late-game variation does not exceed the chance expectation");
    expect(html).toContain("cannot determine whether officials collectively pass up calls");
    expect(html).toContain("cannot isolate an individual");
    expect(html).toContain("Every game credits all three officials");
    expect(html).toContain("None of this is a fairness claim");
    expect(html).toContain("more officials crossed the home-away threshold than expected by chance");
    expect(html).not.toContain("no official tilts the whistle home");

  });

  it("shows the career-drift chance reference and sample", () => {
    const { drift } = driftData;
    expect(rows.at(-1)).toContain(`${drift.officialsTested} officials, ${drift.cells} cells`);
    expect(rows.at(-1)).toContain(`${drift.sharePct}%`);
    expect(rows.at(-1)).toContain(`${drift.chancePct}%`);
  });

  it("keeps the source differences and the extreme-pair chance context in the article", () => {
    const article = renderToStaticMarkup(createElement(RefereeMethodPage));
    expect(article).toContain("some games have a play stream but");
    expect(article).toContain("no box score");
    expect(article).toContain("Smallest p expected from chance");
    expect(article).toContain("The most famous pair");
    expect(article).toContain("BY CHANCE");
    const prose = article.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(prose).toMatch(new RegExp(`${legends.legend.wins} ?– ?${legends.legend.losses}`));
    expect(prose).toContain(String(legends.noiseFloor.mostExtremePFromNoise));
    expect(prose).toContain("both positive and negative extremes");
    expect(prose).toContain("latest 200 games");
    expect(prose).toContain("not a hire date");
    expect(prose).toContain("below the shuffled chance benchmark");
    expect(prose).toContain("cannot rule out individual make-up calls");
    expect(prose).not.toMatch(/\d[a-z]{3,}/);

  });
});
