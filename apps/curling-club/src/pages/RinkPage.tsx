import { useCallback, useId, useState } from 'react';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AdminOnly, AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { RULES_CONFIG } from '../domain/config';
import { recommendedRounds } from '../domain/rules';
import { addEntrant, loadClubBundle, setEntrantWithdrawn, updateTournamentRounds } from '../domain/tournament';
import type { Schema } from '../model';

export function RinkPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadClubBundle(store), [store]);
  const asyncBundle = useAsync(load, [load]);
  usePolling(asyncBundle.reload, 5000);

  const nameId = useId();
  const ratingId = useId();
  const roundsId = useId();

  const [name, setName] = useState('');
  const [rating, setRating] = useState(String(RULES_CONFIG.defaultRating));
  const [roundsInput, setRoundsInput] = useState<string | null>(null);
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
          const activeCount = bundle.entrants.filter((e) => !e.withdrawn).length;
          const withdrawnCount = bundle.entrants.filter((e) => e.withdrawn).length;
          const recRounds = recommendedRounds(activeCount);
          const currentRoundsValue = roundsInput ?? String(tournament.rounds);

          const handleAddEntrant = async (e: React.FormEvent) => {
            e.preventDefault();
            setBusy(true);
            setActionError(null);
            try {
              await addEntrant(store, me.sub, Boolean(me.isAdmin), tournament, name, Number(rating));
              setName('');
              setRating(String(RULES_CONFIG.defaultRating));
              await asyncBundle.reload();
            } catch (err) {
              setActionError(err instanceof Error ? err.message : 'Could not add entrant.');
            } finally {
              setBusy(false);
            }
          };

          const handleSaveRounds = async (e: React.FormEvent) => {
            e.preventDefault();
            setBusy(true);
            setActionError(null);
            try {
              await updateTournamentRounds(store, me.sub, Boolean(me.isAdmin), tournament, Number(currentRoundsValue));
              setRoundsInput(null);
              await asyncBundle.reload();
            } catch (err) {
              setActionError(err instanceof Error ? err.message : 'Could not update rounds.');
            } finally {
              setBusy(false);
            }
          };

          const handleToggleWithdraw = async (entrantId: string, withdrawn: boolean) => {
            const entrant = bundle.entrants.find((x) => x.id === entrantId);
            if (!entrant) return;
            setBusy(true);
            setActionError(null);
            try {
              await setEntrantWithdrawn(store, me.sub, Boolean(me.isAdmin), entrant, withdrawn);
              await asyncBundle.reload();
            } catch (err) {
              setActionError(err instanceof Error ? err.message : 'Could not update entrant.');
            } finally {
              setBusy(false);
            }
          };

          return (
            <div className="space-y-6">
              <PageHeader title="Rink" />

              <StatStrip>
                <Stat label="Active entrants" value={String(activeCount)} />
                <Stat label="Withdrawn" value={String(withdrawnCount)} />
                <Stat label="Configured rounds" value={String(tournament.rounds)} />
                <Stat label="Recommended rounds" value={String(recRounds)} />
              </StatStrip>

              {tournament.rounds < recRounds && (
                <div data-testid="recommended-rounds-warning">
                  <Callout tone="warn" title="Recommended rounds warning">
                    {tournament.rounds} rounds is below the recommended {recRounds} rounds for {activeCount} active
                    entrants (ceil(log2({activeCount})) = {recRounds}). Multiple players may finish unbeaten.
                  </Callout>
                </div>
              )}

              <InlineError error={actionError} />

              <AdminOnly>
                <div className="grid gap-6 md:grid-cols-2">
                  <Section title="Add entrant">
                    <form onSubmit={handleAddEntrant} className="flex flex-wrap items-end gap-3">
                      <Field label="Player name" htmlFor={nameId}>
                        <Input
                          id={nameId}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Jordan Kim"
                          required
                        />
                      </Field>
                      <Field label="Start rating" htmlFor={ratingId}>
                        <Input
                          id={ratingId}
                          type="number"
                          min={RULES_CONFIG.minRating}
                          max={RULES_CONFIG.maxRating}
                          value={rating}
                          onChange={(e) => setRating(e.target.value)}
                          required
                        />
                      </Field>
                      <Button type="submit" disabled={busy}>
                        Add player
                      </Button>
                    </form>
                  </Section>

                  <Section title="Tournament rounds">
                    <form onSubmit={handleSaveRounds} className="flex flex-wrap items-end gap-3">
                      <Field label="Total rounds" htmlFor={roundsId}>
                        <Input
                          id={roundsId}
                          type="number"
                          min={1}
                          max={12}
                          value={currentRoundsValue}
                          onChange={(e) => setRoundsInput(e.target.value)}
                          required
                        />
                      </Field>
                      <Button type="submit" variant="secondary" disabled={busy}>
                        Save rounds
                      </Button>
                    </form>
                  </Section>
                </div>
              </AdminOnly>

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Player</Th>
                      <Th numeric>Start Elo</Th>
                      <Th numeric>Current Elo</Th>
                      <Th numeric>Pts</Th>
                      <Th>Status</Th>
                      <Th>Action</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {bundle.state.standings.map((row) => (
                      <Tr key={row.entrant.id}>
                        <Td className="font-medium text-fg">{row.entrant.personName}</Td>
                        <Td numeric>{row.entrant.startRating}</Td>
                        <Td numeric>{Math.round(row.rating)}</Td>
                        <Td numeric>{row.points.toFixed(1)}</Td>
                        <Td>
                          <Badge tone={row.entrant.withdrawn ? 'neutral' : 'ok'}>
                            {row.entrant.withdrawn ? 'Withdrawn' : 'Active'}
                          </Badge>
                        </Td>
                        <Td>
                          <AdminOnly>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busy}
                              onClick={() => handleToggleWithdraw(row.entrant.id, !row.entrant.withdrawn)}
                            >
                              {row.entrant.withdrawn ? 'Reinstate' : 'Withdraw'}
                            </Button>
                          </AdminOnly>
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
