import { useCallback, useState } from 'react';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  EmptyState,
  PageHeader,
  SegmentedControl,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { boardLetter, computeTournamentState } from '../domain/rules';
import { loadClubBundle } from '../domain/tournament';
import type { ResultOutcome, Schema } from '../model';

export function SweepPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadClubBundle(store), [store]);
  const asyncBundle = useAsync(load, [load]);

  const [picks, setPicks] = useState<Record<string, ResultOutcome>>({});

  return (
    <AppShell>
      <DataState
        state={asyncBundle}
        isEmpty={(b) => !b.tournament}
        empty={<EmptyState title="No tournament yet" />}
      >
        {(bundle) => {
          const unsettled = bundle.state.resolvedPairings.filter(
            (rp) =>
              rp.pairing.round === bundle.state.currentRound &&
              rp.pairing.sideBSub != null &&
              rp.status !== 'confirmed',
          );
          const map = new Map<string, ResultOutcome>(Object.entries(picks));
          const projected = computeTournamentState(
            bundle.entrants,
            bundle.pairings,
            bundle.results,
            bundle.confirms,
            map,
          );
          const projLeader =
            projected.standings.find((s) => !s.entrant.withdrawn)?.entrant.personName.split(' ')[0] ?? '—';

          return (
            <div className="space-y-6">
              <PageHeader
                title="Sweep"
                actions={
                  <Button variant="secondary" onClick={() => setPicks({})} disabled={Object.keys(picks).length === 0}>
                    Reset what-if
                  </Button>
                }
              />

              <StatStrip>
                <Stat label="Unsettled boards" value={String(unsettled.length)} />
                <Stat label="Simulated picks" value={String(Object.keys(picks).length)} />
                <Stat label="Projected leader" value={projLeader} />
              </StatStrip>

              {unsettled.length > 0 && (
                <div className="space-y-3">
                  {unsettled.map((rp) => {
                    const nameA = bundle.state.bySub.get(rp.pairing.sideASub)?.entrant.personName ?? 'A';
                    const nameB = rp.pairing.sideBSub
                      ? (bundle.state.bySub.get(rp.pairing.sideBSub)?.entrant.personName ?? 'B')
                      : 'Bye';
                    return (
                      <div
                        key={rp.pairing.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3"
                      >
                        <div>
                          <div className="font-mono text-xs text-muted">
                            Board {boardLetter(rp.pairing.board)} · {rp.status}
                          </div>
                          <div className="font-medium text-fg">
                            {nameA} vs {nameB}
                          </div>
                        </div>
                        <SegmentedControl
                          label={`What-if outcome for Board ${boardLetter(rp.pairing.board)}`}
                          value={picks[rp.pairing.id] ?? ''}
                          onChange={(val) =>
                            setPicks((prev) => ({ ...prev, [rp.pairing.id]: val as ResultOutcome }))
                          }
                          options={[
                            { value: 'a', label: `${nameA.split(' ')[0]} wins` },
                            { value: 'draw', label: 'Draw' },
                            { value: 'b', label: `${nameB.split(' ')[0]} wins` },
                          ]}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>#</Th>
                      <Th>Player</Th>
                      <Th numeric>Proj. Pts</Th>
                      <Th numeric>Proj. BH-1</Th>
                      <Th numeric>Proj. Elo</Th>
                      <Th>Shift</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {projected.standings
                      .filter((s) => !s.entrant.withdrawn)
                      .map((row) => {
                        const base = bundle.state.bySub.get(row.entrant.personSub);
                        const rankDiff = base ? base.rank - row.rank : 0;
                        return (
                          <Tr key={row.entrant.id}>
                            <Td numeric>{row.rank}</Td>
                            <Td className="font-medium text-fg">{row.entrant.personName}</Td>
                            <Td numeric>{row.points.toFixed(1)}</Td>
                            <Td numeric>{row.buchholzCut1.toFixed(1)}</Td>
                            <Td numeric>{Math.round(row.rating)}</Td>
                            <Td>
                              {rankDiff > 0 ? (
                                <Badge tone="ok">↑ {rankDiff}</Badge>
                              ) : rankDiff < 0 ? (
                                <Badge tone="warn">↓ {Math.abs(rankDiff)}</Badge>
                              ) : (
                                <span className="font-mono text-xs text-muted">—</span>
                              )}
                            </Td>
                          </Tr>
                        );
                      })}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          );
        }}
      </DataState>
    </AppShell>
  );
}
