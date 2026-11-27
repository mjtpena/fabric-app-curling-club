import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  EmptyState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type LensOption,
  type TodayItem,
} from '@x10/shared/ui';

import { boardLetter, recommendedRounds } from '../domain/rules';
import { loadClubBundle } from '../domain/tournament';
import { HouseStage, type HouseLens, type HouseRole } from '../house/HouseStage';
import type { Schema } from '../model';

const LENSES: LensOption<HouseLens>[] = [
  { value: 'rating', label: 'Rating' },
  { value: 'points', label: 'Points' },
  { value: 'buchholz', label: 'Buchholz' },
  { value: 'ghosts', label: 'Round ghosts' },
  { value: 'upsets', label: 'Upsets' },
];

const ROLES: Array<{ value: HouseRole; label: string }> = [
  { value: 'organiser', label: 'Organiser' },
  { value: 'player', label: 'Player' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<HouseLens>('rating');
  const [role, setRole] = useState<HouseRole>(me.isAdmin ? 'organiser' : 'player');
  const [focusSub, setFocusSub] = useState<string | null>(null);
  const [focusPairingId, setFocusPairingId] = useState<string | null>(null);

  const load = useCallback(() => loadClubBundle(store), [store]);
  const asyncBundle = useAsync(load, [load]);
  const bundle = asyncBundle.data;
  usePolling(asyncBundle.reload, 5000);

  useHotkeys({
    '1': () => setLens('rating'),
    '2': () => setLens('points'),
    '3': () => setLens('buchholz'),
    '4': () => setLens('ghosts'),
    '5': () => setLens('upsets'),
    v: () => setRole((r) => (r === 'organiser' ? 'player' : 'organiser')),
    Escape: () => {
      setFocusSub(null);
      setFocusPairingId(null);
    },
  });

  const todayItems: TodayItem[] = useMemo(() => {
    if (!bundle) return [];
    const items: TodayItem[] = [];
    const { state } = bundle;
    const roundPairings = state.resolvedPairings.filter((rp) => rp.pairing.round === state.currentRound);

    const toConfirm = roundPairings.find(
      (rp) =>
        rp.status === 'pending' &&
        rp.latestResult &&
        (role === 'organiser' ||
          ((rp.pairing.sideASub === me.sub || rp.pairing.sideBSub === me.sub) &&
            rp.latestResult.reporterSub !== me.sub)),
    );
    if (toConfirm) {
      const a = state.bySub.get(toConfirm.pairing.sideASub)?.entrant.personName ?? 'Player A';
      const b = toConfirm.pairing.sideBSub
        ? (state.bySub.get(toConfirm.pairing.sideBSub)?.entrant.personName ?? 'Player B')
        : 'Bye';
      items.push({
        id: `pairing:${toConfirm.pairing.id}`,
        title: `Confirm Board ${boardLetter(toConfirm.pairing.board)}`,
        meta: `${a} vs ${b} — reported, awaiting confirmation`,
        severity: 'warn',
      });
    }

    const owed = roundPairings.find(
      (rp) =>
        rp.status === 'open' &&
        (rp.pairing.sideASub === me.sub || rp.pairing.sideBSub === me.sub),
    );
    if (owed) {
      const oppSub = owed.pairing.sideASub === me.sub ? owed.pairing.sideBSub : owed.pairing.sideASub;
      const oppName = oppSub ? (state.bySub.get(oppSub)?.entrant.personName ?? 'Opponent') : 'Bye';
      items.push({
        id: `pairing:${owed.pairing.id}`,
        title: `Report Board ${boardLetter(owed.pairing.board)}`,
        meta: `Your Round ${state.currentRound} game vs ${oppName}`,
        severity: 'info',
      });
    }

    const openBoards = roundPairings.filter((rp) => rp.status === 'open');
    if (openBoards.length > 0) {
      const firstOpen = openBoards[0];
      items.push({
        id: `pairing:${firstOpen.pairing.id}`,
        title: `${openBoards.length} board${openBoards.length === 1 ? '' : 's'} overdue`,
        meta: `Board ${boardLetter(firstOpen.pairing.board)} still unreported in Round ${state.currentRound}`,
        severity: 'bad',
      });
    }

    if (state.upsets.length > 0) {
      const latestUpset = state.upsets[state.upsets.length - 1];
      const winnerName = latestUpset.upsetWinnerSub
        ? (state.bySub.get(latestUpset.upsetWinnerSub)?.entrant.personName ?? 'Underdog')
        : 'Underdog';
      items.push({
        id: `player:${latestUpset.upsetWinnerSub ?? latestUpset.pairing.sideASub}`,
        title: `Upset chalk mark: ${winnerName}`,
        meta: `Round ${latestUpset.pairing.round} Board ${boardLetter(latestUpset.pairing.board)} (>0.30 over expected)`,
        severity: 'ok',
      });
    }

    const leader = state.standings.find((s) => !s.entrant.withdrawn);
    if (leader && items.length < 5) {
      items.push({
        id: `player:${leader.entrant.personSub}`,
        title: `On the button: ${leader.entrant.personName}`,
        meta: `${leader.points.toFixed(1)} pts · Elo ${Math.round(leader.rating)} · BH-1 ${leader.buchholzCut1.toFixed(1)}`,
        severity: 'info',
      });
    }

    return items.slice(0, 5);
  }, [bundle, role, me.sub]);

  const handleTodaySelect = (id: string) => {
    if (id.startsWith('pairing:')) {
      setFocusSub(null);
      setFocusPairingId(id.slice('pairing:'.length));
    } else if (id.startsWith('player:')) {
      setFocusPairingId(null);
      setFocusSub(id.slice('player:'.length));
    }
  };

  return (
    <AppShell immersive>
      <DataState
        state={asyncBundle}
        isEmpty={(b) => !b.tournament}
        empty={<EmptyState title="No tournament yet">Create a tournament in the Rink to set the stones.</EmptyState>}
      >
        {(b) => {
          const tournament = b.tournament!;
          const focusedRow = focusSub ? b.state.bySub.get(focusSub) ?? null : null;
          const focusedPairing = focusPairingId
            ? b.state.resolvedPairings.find((rp) => rp.pairing.id === focusPairingId) ?? null
            : null;
          const activeCount = b.entrants.filter((e) => !e.withdrawn).length;
          const recRounds = recommendedRounds(activeCount);
          const metaText = `${tournament.game} · Round ${b.state.currentRound} of ${tournament.rounds} · ${activeCount} active`;

          return (
            <StagePage
              label="The House"
              view={view}
              title={tournament.name}
              meta={metaText}
              breadcrumb={[
                {
                  label: 'House',
                  onClick: () => {
                    setFocusSub(null);
                    setFocusPairingId(null);
                  },
                },
                ...(focusedRow ? [{ label: focusedRow.entrant.personName }] : []),
                ...(focusedPairing
                  ? [{ label: `Board ${boardLetter(focusedPairing.pairing.board)}` }]
                  : []),
              ]}
              topRight={
                <ViewToggle
                  value={view}
                  onChange={setView}
                  stageLabel="House"
                  listLabel="List"
                  glass={view === 'stage'}
                />
              }
              lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
              legend={
                <Legend
                  title="Ice key"
                  collapsible
                  items={[
                    { label: 'Confirmed', color: '#3b6998' },
                    { label: 'Awaiting confirm', color: '#b57d32' },
                    { label: 'Disputed / overdue', color: '#9e4b4b' },
                    { label: 'Chalk × = upset (>0.30)', color: '#64748b' },
                  ]}
                />
              }
              bottomRight={<ViewAsSwitch options={ROLES} value={role} onChange={setRole} />}
              side={
                <TodayPanel
                  bare
                  items={todayItems}
                  activeId={
                    focusPairingId
                      ? `pairing:${focusPairingId}`
                      : focusSub
                        ? `player:${focusSub}`
                        : undefined
                  }
                  onSelect={(item) => handleTodaySelect(item.id)}
                />
              }
              sideCount={todayItems.length}
              stage={
                <div className="relative h-full w-full">
                  <HouseStage
                    state={b.state}
                    lens={lens}
                    role={role}
                    actorSub={me.sub}
                    focusSub={focusSub}
                    focusPairingId={focusPairingId}
                    onSelectPlayer={(sub) => {
                      setFocusPairingId(null);
                      setFocusSub(sub);
                    }}
                    onSelectPairing={(pid) => {
                      setFocusSub(null);
                      setFocusPairingId(pid);
                    }}
                  />

                  {tournament.rounds < recRounds && (
                    <div className="pointer-events-auto absolute top-20 left-4 z-20">
                      <Badge tone="warn">
                        {tournament.rounds} rounds set — {recRounds} recommended for {activeCount} players
                      </Badge>
                    </div>
                  )}

                  {(focusedRow || focusedPairing) && (
                    <FloatingPanel
                      className="pointer-events-auto absolute bottom-20 left-4 z-20 w-72 p-3"
                      data-testid="house-focus-card"
                    >
                      {focusedRow && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-fg">{focusedRow.entrant.personName}</span>
                            <Badge tone="info">#{focusedRow.rank}</Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-2 font-mono text-xs text-muted">
                            <div>
                              <div className="text-[10px] uppercase">Pts</div>
                              <div className="font-semibold text-fg">{focusedRow.points.toFixed(1)}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase">Elo</div>
                              <div className="font-semibold text-fg">
                                {Math.round(focusedRow.rating)}{' '}
                                <span className="text-[10px] text-muted">
                                  ({focusedRow.ratingDelta >= 0 ? '+' : ''}
                                  {Math.round(focusedRow.ratingDelta)})
                                </span>
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase">BH-1</div>
                              <div className="font-semibold text-fg">{focusedRow.buchholzCut1.toFixed(1)}</div>
                            </div>
                          </div>
                          <div className="pt-1 text-xs">
                            <Link to="/scoreboard" className="text-accent-11 underline">
                              Open Scoreboard →
                            </Link>
                          </div>
                        </div>
                      )}
                      {focusedPairing && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-fg">
                              Round {focusedPairing.pairing.round} · Board{' '}
                              {boardLetter(focusedPairing.pairing.board)}
                            </span>
                            <Badge
                              tone={
                                focusedPairing.status === 'confirmed'
                                  ? 'ok'
                                  : focusedPairing.status === 'pending'
                                    ? 'warn'
                                    : focusedPairing.status === 'disputed'
                                      ? 'bad'
                                      : 'neutral'
                              }
                            >
                              {focusedPairing.status}
                            </Badge>
                          </div>
                          <div className="text-xs text-fg">
                            {b.state.bySub.get(focusedPairing.pairing.sideASub)?.entrant.personName ?? 'Player A'}{' '}
                            vs{' '}
                            {focusedPairing.pairing.sideBSub
                              ? (b.state.bySub.get(focusedPairing.pairing.sideBSub)?.entrant.personName ?? 'Player B')
                              : 'Bye (1.0 pt)'}
                          </div>
                          {focusedPairing.pairing.reason && (
                            <div className="text-[11px] text-muted">{focusedPairing.pairing.reason}</div>
                          )}
                          <div className="pt-1 text-xs">
                            <Link to="/scoreboard" className="text-accent-11 underline">
                              Report / Confirm →
                            </Link>
                          </div>
                        </div>
                      )}
                    </FloatingPanel>
                  )}
                </div>
              }
              list={
                <div className="mx-auto max-w-5xl p-4 sm:p-6">
                  <TableWrap>
                    <Table>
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
                        {b.state.standings.map((row) => (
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
                              ) : row.upsetCount > 0 ? (
                                <Badge tone="ok">{row.upsetCount} upset</Badge>
                              ) : (
                                <Badge tone="info">Active</Badge>
                              )}
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </div>
              }
            />
          );
        }}
      </DataState>
    </AppShell>
  );
}
