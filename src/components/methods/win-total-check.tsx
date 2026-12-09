import { Note, Prose, Section } from "@/components/behind-the-data-parts";
import { DataTable } from "@/components/ui/data-table";
import benchmark from "@/data/win-total-benchmark.json";
import { signedNumber } from "@/lib/signed-number";
import { TYPE } from "@/lib/terminal-styles";

function pct(overs: number, n: number) {
  return `${(100 * overs / n).toFixed(1)}%`;
}

export function WinTotalCheck() {
  return (
    <Section label="THE MARKET CHECK" title="Preseason win totals: no consistent relationship">
        <Prose>
          Did teams with friendlier schedules beat their preseason win-total lines? Across{" "}
          {benchmark.seasonsCovered} seasons of archived lines, not consistently:
        </Prose>
        <DataTable
          wrapperClassName="overflow-x-auto"
          width="numeric"
          rows={benchmark.buckets}
          rowKey={(b) => b.label}
          columns={[
            { label: "Net edge", unit: "games", cell: (b) => b.label },
            {
              label: "Went over",
              unit: "% · overs / teams",
              numeric: true,
              // The rate first, the team-seasons it rests on beneath it (D-143).
              cell: (b) => (
                <>
                  <strong data-fc-rate="" data-fc-n={b.n}>{pct(b.overs, b.n)}</strong>
                  <br />
                  <span style={{ fontSize: TYPE.micro, color: "var(--term-text-muted)", whiteSpace: "nowrap" }}>
                    {b.overs}&nbsp;/&nbsp;{b.n}
                  </span>
                </>
              ),
            },
          ]}
        />
        <Prose>
          The correlation between net edge games and finishing over the line is
          r&nbsp;=&nbsp;{signedNumber(benchmark.correlation.r, 4)} across{" "}
          {benchmark.correlation.n} team-seasons. The archive does not show a consistent
          relationship between net edge and beating the line. That does not prove the market prices the schedule fully, or rule out every betting strategy.
        </Prose>
        <Note>
          Lines from the {benchmark.source}, {benchmark.firstSeason} through{" "}
          {benchmark.lastSeason}. The 1998-99 lockout had no lines. 2019-20 is skipped because
          it stopped at 63 to 67 games, so no win total could resolve. {benchmark.pushes} pushes
          are left out. Overs hit <span data-fc-rate="" data-fc-n={benchmark.overall.n}>{pct(benchmark.overall.overs, benchmark.overall.n)}</span> overall.
          Before anything was computed, the archive&rsquo;s win counts matched this site&rsquo;s
          records for all {benchmark.teamSeasons} team-seasons.
        </Note>
      </Section>
  );
}
