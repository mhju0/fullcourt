import type { Metadata } from "next";
import { BehindTheDataShell } from "@/components/behind-the-data-shell";
import { Note, Prose, Section } from "@/components/behind-the-data-parts";
import { DataTable } from "@/components/ui/data-table";
import { PLAYOFF_BEST_OF_FIVE, PLAYOFF_ENTRY_REST_BUCKETS, PLAYOFF_GRIND_EXOGENOUS } from "@/lib/playoff-rest-facts";
import { playoffStudy } from "@/lib/playoff-study";
import { signedNumber } from "@/lib/signed-number";

export const metadata: Metadata = {
  title: "Playoffs · Behind the Data",
  description: "How the playoff study compares rounds by previous series length, days off before Game 1, and regular-season team strength.",
};

function LabelWithSeries({ label, n }: { label: string; n: number }) {
  return <>{label}<small className="block">{n} series</small></>;
}

export default function PlayoffMethodPage() {
  const { base } = playoffStudy();
  return (
    <BehindTheDataShell topic="playoffs" title="Playoffs" eyebrow="BEHIND THE DATA · PLAYOFFS"
      description="How previous series length and days off relate to what happened from round 2 on.">
      <Section label="THE COMPARISON" title="Comparing previous rounds">
        <Prose>Rounds 2 and later have a previous round to measure. The reference is the home-court teams’ record across all {base.n} series in those rounds, <span data-fc-rate="" data-fc-n={base.n}>{base.pct.toFixed(1)}%</span>. First rounds and play-in games are excluded.</Prose>
        <Prose>
          <strong>Series length and time off can disagree.</strong> Imagine a team
          finishing a sweep on Friday while its next opponent wins Game 7 on Thursday.
          If they meet on Sunday, the team that played fewer games has only Saturday
          off. Its opponent has both Friday and Saturday.
        </Prose>
      </Section>
      <Section label="&ldquo;ISN&rsquo;T THAT JUST THE BETTER TEAM?&rdquo;" title="Accounting for team strength" disclosure>
        <Prose>
          A short previous series can mean a strong team as well as a rested one. To narrow
          that down, this keeps only teams that closed their own last round early, then splits
          them by how long their opponent&rsquo;s last round ran. It narrows the comparison
          but does not remove differences in team quality.
        </Prose>
        <DataTable
          rows={[
            { label: "Opponent closed early", ...PLAYOFF_GRIND_EXOGENOUS.oppClosedEarly },
            { label: "Opponent went long", ...PLAYOFF_GRIND_EXOGENOUS.oppWentLong },
          ]}
          rowKey={(r) => r.label}
          rowAttrs={(_r, i) =>
            i === 1 ? { style: { borderTop: "1px solid var(--term-border)" } } : {}
          }
          columns={[
            {
              label: "OPPONENT'S LAST ROUND",
              style: { fontWeight: 700 },
              cell: (r) => <LabelWithSeries label={r.label} n={r.n} />,
            },
            {
              label: "YOU WON",
              unit: "SERIES %",
              numeric: true,
              cell: (r) => (
                <span data-fc-rate="" data-fc-n={r.n}>
                  {r.winPct.toFixed(1)}
                </span>
              ),
            },
            {
              label: "RECORD EDGE",
              unit: "WIN % PTS",
              numeric: true,
              // Stored as a 0–1 fraction; printed in percentage points to match the WIN% unit.
              cell: (r) => signedNumber(r.meanWinPctDiff * 100, 1),
            },
          ]}
        />
        <Prose>
          The two groups are{" "}
          {(
            PLAYOFF_GRIND_EXOGENOUS.oppWentLong.winPct -
            PLAYOFF_GRIND_EXOGENOUS.oppClosedEarly.winPct
          ).toFixed(1)}{" "}
          points apart. Teams facing a long-series opponent also had slightly better records,
          which muddies the comparison.
        </Prose>
        <Prose>
          A second cut: rounds 2 and later, teams within eight points of each other in
          regular-season win percentage, with no filter on the team&rsquo;s own last round.
          Teams won{" "}
          <strong>
            {PLAYOFF_GRIND_EXOGENOUS.closeMatchupOppClosedEarly.winPct.toFixed(1)}% against an
            opponent that closed early and{" "}
            {PLAYOFF_GRIND_EXOGENOUS.closeMatchupOppWentLong.winPct.toFixed(1)}% against one that
            went long
          </strong>{" "}
          ({PLAYOFF_GRIND_EXOGENOUS.closeMatchupOppClosedEarly.n} and{" "}
          {PLAYOFF_GRIND_EXOGENOUS.closeMatchupOppWentLong.n} series), a gap of{" "}
          {(
            PLAYOFF_GRIND_EXOGENOUS.closeMatchupOppWentLong.winPct -
            PLAYOFF_GRIND_EXOGENOUS.closeMatchupOppClosedEarly.winPct
          ).toFixed(1)}{" "}
          points.
        </Prose>
        <Prose>
          For teams that went long themselves, the gap reverses by{" "}
          {Math.abs(PLAYOFF_GRIND_EXOGENOUS.mirrorDeltaPts).toFixed(1)}{" "}points. So the pattern
          depends on both teams&rsquo; last rounds.
        </Prose>
        <Prose>
          The same question by days of rest before Game 1, rounds 2 and later:
        </Prose>
        <DataTable
          rows={PLAYOFF_ENTRY_REST_BUCKETS}
          rowKey={(b) => b.label}
          rowAttrs={(_b, i) =>
            i > 0 ? { style: { borderTop: "1px solid var(--term-border)" } } : {}
          }
          columns={[
            {
              label: "HOME-COURT TEAM",
              unit: "REST VS OPPONENT",
              style: { fontWeight: 700 },
              cell: (b) => <LabelWithSeries label={b.label} n={b.n} />,
            },
            {
              label: "IT WON",
              unit: "SERIES %",
              numeric: true,
              cell: (b) => <span data-fc-rate="" data-fc-n={b.n}>{b.winPct.toFixed(1)}</span>,
            },
          ]}
        />
        <Note>
          <strong>What we cannot tell you:</strong> whether this is fatigue. A team that needed
          seven games may also be weaker than its record says. Series results cannot separate
          the two, and they say nothing about player recovery.
        </Note>
        <Note>
          &ldquo;Closed early&rdquo; means winning the last round within one game of a sweep.
          &ldquo;Went long&rdquo; means two or more games beyond a sweep: game 6 or 7 of a
          best-of-seven, game 5 of a best-of-five. Grind counts games beyond a sweep, not games
          played, because {PLAYOFF_BEST_OF_FIVE.round1BestOfFive} of{" "}
          {PLAYOFF_BEST_OF_FIVE.round1Total} first rounds here were best-of-five. In those, five
          games is the full distance, not an early close.
        </Note>
      </Section>

    </BehindTheDataShell>
  );
}
