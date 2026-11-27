import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Stat, StatStrip } from '@x10/shared/ui';

import { RULES_CONFIG } from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader title="About Curling Club" />

        <Section title="The idea">
          <p className="text-sm leading-relaxed text-fg">
            Office foosball and chess tournaments usually fail the same way: a knockout bracket sends half the office
            home after one game, a round robin drags on for ten weeks, and reported scores get disputed. Curling Club
            runs a Dutch-style Swiss tournament where everyone plays every round, pairings are explained, results
            require opponent confirmation, and standings use proper tiebreaks and Elo ratings.
          </p>
        </Section>

        <Section title="Rules & thresholds">
          <StatStrip>
            <Stat
              label="Win / Draw / Loss"
              value={`${RULES_CONFIG.pointsWin} / ${RULES_CONFIG.pointsDraw} / ${RULES_CONFIG.pointsLoss}`}
            />
            <Stat
              label="Elo K-factor"
              value={`${RULES_CONFIG.kFactorNew} (<${RULES_CONFIG.kFactorThresholdGames}) · ${RULES_CONFIG.kFactorEstablished}`}
            />
            <Stat label="Upset chalk mark" value={`> +${RULES_CONFIG.upsetDeltaThreshold.toFixed(2)} over E`} />
            <Stat label="Recommended rounds" value="ceil(log2 N)" />
          </StatStrip>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">
            <li>
              <strong className="text-fg">Dutch Swiss pairing:</strong> Players are sorted by points then rating. Within
              each score group, the top half pairs against the bottom half without repeating an opponent; leftovers
              float down and the bye goes to the lowest-ranked player without a prior bye.
            </li>
            <li>
              <strong className="text-fg">Dual confirmation:</strong> A reported result is shown immediately on the
              Scoreboard and House, but only counts toward points, tiebreaks, and Elo after the opponent (or organiser)
              confirms it.
            </li>
            <li>
              <strong className="text-fg">Elo replay:</strong> Ratings are derived by replaying confirmed results in
              round order using <code className="font-mono">E = 1 / (1 + 10^((Rb - Ra) / 400))</code> and{' '}
              <code className="font-mono">R&apos; = R + K × (S - E)</code>. All boards in a round update simultaneously.
            </li>
            <li>
              <strong className="text-fg">Tiebreaks:</strong> Buchholz cut-1 (sum of opponents&apos; scores dropping the
              lowest; a bye counts as a virtual opponent with the player&apos;s own score), then Sonneborn–Berger, then
              head-to-head, then current rating.
            </li>
          </ul>
        </Section>

        <Callout tone="info" title="Process support notice">
          Curling Club supports office tournament organisation and fair tiebreak calculation; it is not an official
          FIDE or national federation rating authority.
        </Callout>
      </div>
    </AppShell>
  );
}
