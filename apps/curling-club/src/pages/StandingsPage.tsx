import { useCallback } from 'react';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  EmptyState,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { loadClubBundle } from '../domain/tournament';
import type { Schema } from '../model';

export function StandingsPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadClubBundle(store), [store]);
  const asyncBundle = useAsync(load, [load]);
  usePolling(asyncBundle.reload, 5000);

  return (
    <AppShell>
      <DataState
        state={asyncBundle}
        isEmpty={(b) => !b.tournament}
        empty={<EmptyState title="No tournament yet" />}
      >
        {(bundle) => {
          const tournament = bundle.tournament!;
          return (
            <div className="space-y-6">
              <PageHeader
                title="Standings"
                actions={
                  <Button variant="secondary" onClick={() => window.print()}>
                    Print sheet
                  </Button>
                }
              />

              <StatStrip>
                <Stat label="Tournament" value={tournament.name} />
                <Stat label="Round" value={`${bundle.state.currentRound} of ${tournament.rounds}`} />
                <Stat label="Confirmed upsets" value={String(bundle.state.upsets.length)} />
              </StatStrip>

              <TableWrap>
                <Table data-testid="standings-table">
                  <thead>
                    <Tr>
                      <Th>#</Th>
                      <Th>Player</Th>
                      <Th numeric>Pts</Th>
                      <Th numeric>BH-1</Th>
                      <Th numeric>SB</Th>
                      <Th numeric>Rating</Th>
                      <Th numeric>ΔElo</Th>
                      <Th>W-D-L</Th>
                      <Th>Status</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {bundle.state.standings.map((row) => (
                      <Tr key={row.entrant.id}>
                        <Td numeric>{row.rank}</Td>
                        <Td className="font-medium text-fg">{row.entrant.personName}</Td>
                        <Td numeric>{row.points.toFixed(1)}</Td>
                        <Td numeric>{row.buchholzCut1.toFixed(1)}</Td>
                        <Td numeric>{row.sonnebornBerger.toFixed(1)}</Td>
                        <Td numeric>{Math.round(row.rating)}</Td>
                        <Td numeric>
                          {row.ratingDelta >= 0 ? '+' : ''}
                          {Math.round(row.ratingDelta)}
                        </Td>
                        <Td className="font-mono text-xs text-muted">
                          {row.wins}-{row.draws}-{row.losses}
                          {row.byes > 0 ? ` (+${row.byes}B)` : ''}
                        </Td>
                        <Td>
                          {row.entrant.withdrawn ? (
                            <Badge tone="neutral">Withdrawn</Badge>
                          ) : (
                            <Badge tone="ok">Active</Badge>
                          )}
                        </Td>
                      </Tr>
                    ))}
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
