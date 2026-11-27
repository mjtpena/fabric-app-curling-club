import { useCallback, useState } from 'react';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AdminOnly, AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  EmptyState,
  InlineError,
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

import { boardLetter, recommendedRounds } from '../domain/rules';
import { generateNextRound, loadClubBundle } from '../domain/tournament';
import type { Schema } from '../model';

export function DrawPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadClubBundle(store), [store]);
  const asyncBundle = useAsync(load, [load]);
  usePolling(asyncBundle.reload, 5000);

  const [selectedRound, setSelectedRound] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  return (
    <AppShell>
      <DataState
        state={asyncBundle}
        isEmpty={(b) => !b.tournament}
        empty={<EmptyState title="No tournament yet" />}
      >
        {(bundle) => {
          const tournament = bundle.tournament!;
          const rounds = Array.from(new Set(bundle.pairings.map((p) => p.round))).sort((a, b) => a - b);
          const activeRound = selectedRound ? Number(selectedRound) : bundle.state.currentRound;
          const roundPairings = bundle.state.resolvedPairings
            .filter((rp) => rp.pairing.round === activeRound)
            .sort((a, b) => a.pairing.board - b.pairing.board);
          const activeEntrants = bundle.entrants.filter((e) => !e.withdrawn).length;
          const recRounds = recommendedRounds(activeEntrants);

          const handleDrawNext = async () => {
            setBusy(true);
            setActionError(null);
            try {
              await generateNextRound(store, me.sub, Boolean(me.isAdmin), bundle);
              setSelectedRound(String(bundle.state.currentRound + 1));
              await asyncBundle.reload();
            } catch (err) {
              setActionError(err instanceof Error ? err.message : 'Failed to draw next round.');
            } finally {
              setBusy(false);
            }
          };

          return (
            <div className="space-y-6">
              <PageHeader
                title="Draw"
                actions={
                  <AdminOnly>
                    <Button
                      onClick={handleDrawNext}
                      disabled={busy || bundle.state.currentRound >= tournament.rounds}
                    >
                      {bundle.state.currentRound >= tournament.rounds
                        ? 'Final round drawn'
                        : `Draw Round ${bundle.state.currentRound + 1}`}
                    </Button>
                  </AdminOnly>
                }
              />

              <StatStrip>
                <Stat label="Current round" value={`${bundle.state.currentRound} / ${tournament.rounds}`} />
                <Stat label="Active players" value={String(activeEntrants)} />
                <Stat label="Recommended rounds" value={String(recRounds)} />
                <Stat label="Boards this round" value={String(roundPairings.length)} />
              </StatStrip>

              {tournament.rounds < recRounds && (
                <Callout tone="warn" title="Fewer rounds than recommended">
                  {tournament.rounds} rounds are set for {activeEntrants} active entrants. Dutch Swiss recommends at
                  least {recRounds} rounds (ceil(log2({activeEntrants}))) for a unique unbeaten leader.
                </Callout>
              )}

              <InlineError error={actionError} />

              {rounds.length > 0 && (
                <SegmentedControl
                  label="Round selector"
                  value={String(activeRound)}
                  onChange={setSelectedRound}
                  options={rounds.map((r) => ({ value: String(r), label: `Round ${r}` }))}
                />
              )}

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Board</Th>
                      <Th>Side A</Th>
                      <Th>Side B</Th>
                      <Th>Status</Th>
                      <Th>Why this pairing</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {roundPairings.map((rp) => {
                      const a = bundle.state.bySub.get(rp.pairing.sideASub);
                      const b = rp.pairing.sideBSub ? bundle.state.bySub.get(rp.pairing.sideBSub) : null;
                      return (
                        <Tr key={rp.pairing.id}>
                          <Td className="font-mono font-semibold">
                            {rp.pairing.sideBSub ? `Board ${boardLetter(rp.pairing.board)}` : 'Bye'}
                          </Td>
                          <Td>
                            <span className="font-medium text-fg">{a?.entrant.personName ?? rp.pairing.sideASub}</span>
                            {a && <span className="ml-2 font-mono text-xs text-muted">{Math.round(a.rating)}</span>}
                          </Td>
                          <Td>
                            {b ? (
                              <>
                                <span className="font-medium text-fg">{b.entrant.personName}</span>
                                <span className="ml-2 font-mono text-xs text-muted">{Math.round(b.rating)}</span>
                              </>
                            ) : (
                              <span className="text-muted">Full-point bye (1.0)</span>
                            )}
                          </Td>
                          <Td>
                            <Badge
                              tone={
                                rp.status === 'confirmed'
                                  ? 'ok'
                                  : rp.status === 'pending'
                                    ? 'warn'
                                    : rp.status === 'disputed'
                                      ? 'bad'
                                      : 'neutral'
                              }
                            >
                              {rp.status}
                            </Badge>
                          </Td>
                          <Td className="text-xs text-muted">{rp.pairing.reason ?? 'Swiss pairing'}</Td>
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
