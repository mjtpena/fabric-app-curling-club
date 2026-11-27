import { useCallback, useState } from 'react';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  EmptyState,
  InlineError,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { boardLetter, type ResolvedPairing } from '../domain/rules';
import { confirmResult, loadClubBundle, reportResult } from '../domain/tournament';
import type { ResultOutcome, Schema } from '../model';

export function ScoreboardPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadClubBundle(store), [store]);
  const asyncBundle = useAsync(load, [load]);
  usePolling(asyncBundle.reload, 5000);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleReport = async (rp: ResolvedPairing, outcome: ResultOutcome) => {
    setBusyId(rp.pairing.id);
    setActionError(null);
    try {
      await reportResult(
        store,
        me.sub,
        rp.pairing,
        outcome,
        outcome === 'a' ? 1 : 0,
        outcome === 'b' ? 1 : 0,
      );
      await asyncBundle.reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not report result.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirm = async (rp: ResolvedPairing, agrees: boolean) => {
    if (!rp.latestResult) return;
    setBusyId(rp.pairing.id);
    setActionError(null);
    try {
      await confirmResult(store, me.sub, rp.pairing, rp.latestResult, agrees);
      await asyncBundle.reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not confirm result.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <DataState
        state={asyncBundle}
        isEmpty={(b) => !b.tournament}
        empty={<EmptyState title="No tournament yet" />}
      >
        {(bundle) => {
          const tournament = bundle.tournament!;
          const currentPairings = bundle.state.resolvedPairings
            .filter((rp) => rp.pairing.round === bundle.state.currentRound)
            .sort((a, b) => a.pairing.board - b.pairing.board);

          let confirmed = 0;
          let pending = 0;
          let open = 0;
          let disputed = 0;
          for (const rp of currentPairings) {
            if (rp.status === 'confirmed' || rp.status === 'bye') confirmed++;
            else if (rp.status === 'pending') pending++;
            else if (rp.status === 'disputed') disputed++;
            else open++;
          }

          return (
            <div className="space-y-6">
              <PageHeader title="Scoreboard" />

              <StatStrip>
                <Stat label="Round" value={`${bundle.state.currentRound} of ${tournament.rounds}`} />
                <Stat label="Confirmed" value={String(confirmed)} />
                <Stat label="Awaiting confirm" value={String(pending)} />
                <Stat label="Open / disputed" value={String(open + disputed)} />
              </StatStrip>

              <InlineError error={actionError} />

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Board</Th>
                      <Th>Matchup</Th>
                      <Th>Reported</Th>
                      <Th>Status</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {currentPairings.map((rp) => {
                      const nameA = bundle.state.bySub.get(rp.pairing.sideASub)?.entrant.personName ?? rp.pairing.sideASub;
                      const nameB = rp.pairing.sideBSub
                        ? (bundle.state.bySub.get(rp.pairing.sideBSub)?.entrant.personName ?? rp.pairing.sideBSub)
                        : null;
                      const isPlayer =
                        me.sub === rp.pairing.sideASub || me.sub === rp.pairing.sideBSub;
                      const canReport =
                        rp.pairing.sideBSub != null &&
                        (rp.status === 'open' || rp.status === 'disputed') &&
                        (isPlayer || me.isAdmin);
                      const canConfirm =
                        rp.status === 'pending' &&
                        rp.latestResult != null &&
                        rp.latestResult.reporterSub !== me.sub &&
                        (isPlayer || me.isAdmin);

                      const outcomeLabel = rp.latestResult
                        ? rp.latestResult.outcome === 'a'
                          ? `${nameA} won`
                          : rp.latestResult.outcome === 'b'
                            ? `${nameB ?? 'Side B'} won`
                            : 'Draw (½–½)'
                        : rp.status === 'bye'
                          ? 'Bye (1–0)'
                          : '—';

                      return (
                        <Tr key={rp.pairing.id} data-testid={`board-row-${boardLetter(rp.pairing.board)}`}>
                          <Td className="font-mono font-semibold">
                            {rp.pairing.sideBSub ? `Board ${boardLetter(rp.pairing.board)}` : 'Bye'}
                          </Td>
                          <Td>
                            <div className="font-medium text-fg">
                              {nameA} {nameB ? `vs ${nameB}` : '(Bye)'}
                            </div>
                            {rp.expectedA != null && (
                              <div className="font-mono text-xs text-muted">
                                Expected: {(rp.expectedA * 100).toFixed(0)}% / {((1 - rp.expectedA) * 100).toFixed(0)}%
                              </div>
                            )}
                          </Td>
                          <Td className="text-sm text-fg">
                            {outcomeLabel}
                            {rp.isUpset && (
                              <span className="ml-2">
                                <Badge tone="ok">Upset</Badge>
                              </span>
                            )}
                          </Td>
                          <Td>
                            <Badge
                              tone={
                                rp.status === 'confirmed' || rp.status === 'bye'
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
                          <Td>
                            <div className="flex flex-wrap gap-1.5">
                              {canReport && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={busyId === rp.pairing.id}
                                    onClick={() => handleReport(rp, 'a')}
                                  >
                                    {nameA.split(' ')[0]} wins
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={busyId === rp.pairing.id}
                                    onClick={() => handleReport(rp, 'draw')}
                                  >
                                    Draw
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={busyId === rp.pairing.id}
                                    onClick={() => handleReport(rp, 'b')}
                                  >
                                    {nameB?.split(' ')[0] ?? 'B'} wins
                                  </Button>
                                </>
                              )}
                              {canConfirm && (
                                <>
                                  <Button
                                    size="sm"
                                    disabled={busyId === rp.pairing.id}
                                    onClick={() => handleConfirm(rp, true)}
                                  >
                                    Confirm
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={busyId === rp.pairing.id}
                                    onClick={() => handleConfirm(rp, false)}
                                  >
                                    Dispute
                                  </Button>
                                </>
                              )}
                              {!canReport && !canConfirm && (
                                <span className="text-xs text-muted">
                                  {rp.status === 'pending' ? 'Waiting on opponent' : 'Settled'}
                                </span>
                              )}
                            </div>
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
