import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { Confirm, Entrant, Pairing, Result, Schema } from './model';
import { computeTournamentState, pairSwissRound } from './domain/rules';

const PLAYERS: Array<{ sub: string; name: string; rating: number; withdrawn?: boolean }> = [
  { sub: 'player-elena', name: 'Elena Lindqvist', rating: 1690 },
  { sub: 'player-marcus', name: 'Marcus Vance', rating: 1630 },
  { sub: 'player-kenji', name: 'Kenji Takahashi', rating: 1585 },
  { sub: 'demo-admin', name: 'Alex Rivera', rating: 1520 },
  { sub: 'demo-user', name: 'Sam Taylor', rating: 1465 },
  { sub: 'player-nadia', name: 'Nadia Okafor', rating: 1430 },
  { sub: 'player-liam', name: 'Liam Gallagher', rating: 1395 },
  { sub: 'player-claire', name: 'Claire Beaumont', rating: 1350 },
  { sub: 'player-priya', name: 'Priya Nair', rating: 1320, withdrawn: true },
  { sub: 'player-tomas', name: 'Tomas Novak', rating: 1290 },
  { sub: 'player-hannah', name: 'Hannah Cho', rating: 1255 },
  { sub: 'player-devon', name: 'Devon Brooks', rating: 1210 },
  { sub: 'player-sofia', name: 'Sofia Morales', rating: 1165 },
  { sub: 'player-owen', name: 'Owen Pritchard', rating: 1110 },
];

function hoursAgo(now: Date, hours: number): string {
  return new Date(now.getTime() - hours * 3600_000).toISOString();
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const orgSub = ctx.people[0]?.sub ?? 'demo-admin';
  const tournamentRepo = store.repo('Tournament');
  const entrantRepo = store.repo('Entrant');
  const pairingRepo = store.repo('Pairing');
  const resultRepo = store.repo('Result');
  const confirmRepo = store.repo('Confirm');

  const tournament = await tournamentRepo.create({
    name: 'Winter Solstice Chess Open',
    game: 'Blitz Chess (5+3)',
    rounds: 4,
    organiserSub: orgSub,
    status: 'running',
  });

  const entrants: Entrant[] = [];
  for (const p of PLAYERS) {
    const e = await entrantRepo.create({
      tournamentId: tournament.id,
      organiserSub: orgSub,
      personSub: p.sub,
      personName: p.name,
      startRating: p.rating,
      withdrawn: false,
    });
    entrants.push(e);
  }

  const pairings: Pairing[] = [];
  const results: Result[] = [];
  const confirms: Confirm[] = [];

  // Round 1: all 14 active -> 7 boards, all confirmed.
  const state0 = computeTournamentState(entrants, pairings, results, confirms);
  const r1Proposed = pairSwissRound(state0.standings, pairings);
  for (let i = 0; i < r1Proposed.length; i++) {
    const prop = r1Proposed[i];
    const pairing = await pairingRepo.create({
      tournamentId: tournament.id,
      organiserSub: orgSub,
      round: 1,
      board: prop.board,
      sideASub: prop.sideASub,
      sideBSub: prop.sideBSub,
      reason: prop.reason,
    });
    pairings.push(pairing);
    if (pairing.sideBSub) {
      const outcome = i === 1 ? 'b' : i === 4 ? 'draw' : 'a';
      const res = await resultRepo.create({
        pairingId: pairing.id,
        tournamentId: tournament.id,
        reporterSub: pairing.sideASub,
        outcome,
        scoreA: outcome === 'a' ? 1 : 0,
        scoreB: outcome === 'b' ? 1 : 0,
        at: hoursAgo(ctx.now, 72 - i),
      });
      results.push(res);
      const conf = await confirmRepo.create({
        resultId: res.id,
        tournamentId: tournament.id,
        confirmerSub: pairing.sideBSub,
        agrees: true,
        at: hoursAgo(ctx.now, 71 - i),
      });
      confirms.push(conf);
    }
  }

  // Withdraw Priya Nair before Round 2 -> 13 active players -> 1 bye history
  const priya = entrants.find((e) => e.personSub === 'player-priya');
  if (priya) {
    const updated = await entrantRepo.update(priya.id, { withdrawn: true });
    priya.withdrawn = updated.withdrawn;
  }

  // Round 2: 13 active -> 6 boards + 1 bye, all confirmed.
  const state1 = computeTournamentState(entrants, pairings, results, confirms);
  const r2Proposed = pairSwissRound(state1.standings, pairings);
  for (let i = 0; i < r2Proposed.length; i++) {
    const prop = r2Proposed[i];
    const pairing = await pairingRepo.create({
      tournamentId: tournament.id,
      organiserSub: orgSub,
      round: 2,
      board: prop.board,
      sideASub: prop.sideASub,
      sideBSub: prop.sideBSub,
      reason: prop.reason,
    });
    pairings.push(pairing);
    if (pairing.sideBSub) {
      const outcome = i === 2 ? 'b' : i === 0 ? 'draw' : 'a';
      const res = await resultRepo.create({
        pairingId: pairing.id,
        tournamentId: tournament.id,
        reporterSub: pairing.sideASub,
        outcome,
        scoreA: outcome === 'a' ? 1 : 0,
        scoreB: outcome === 'b' ? 1 : 0,
        at: hoursAgo(ctx.now, 40 - i),
      });
      results.push(res);
      const conf = await confirmRepo.create({
        resultId: res.id,
        tournamentId: tournament.id,
        confirmerSub: pairing.sideBSub,
        agrees: true,
        at: hoursAgo(ctx.now, 39 - i),
      });
      confirms.push(conf);
    }
  }

  // Round 3: 13 active -> 6 boards + 1 bye.
  // Two confirmed, two reported-awaiting-confirmation, one overdue, one open.
  const state2 = computeTournamentState(entrants, pairings, results, confirms);
  const r3Proposed = pairSwissRound(state2.standings, pairings);
  let boardCounter = 0;
  for (let i = 0; i < r3Proposed.length; i++) {
    const prop = r3Proposed[i];
    const pairing = await pairingRepo.create({
      tournamentId: tournament.id,
      organiserSub: orgSub,
      round: 3,
      board: prop.board,
      sideASub: prop.sideASub,
      sideBSub: prop.sideBSub,
      reason: prop.reason,
    });
    pairings.push(pairing);
    if (!pairing.sideBSub) continue;

    boardCounter++;
    if (boardCounter <= 2) {
      const outcome = boardCounter === 1 ? 'a' : 'b';
      const res = await resultRepo.create({
        pairingId: pairing.id,
        tournamentId: tournament.id,
        reporterSub: pairing.sideASub,
        outcome,
        scoreA: outcome === 'a' ? 1 : 0,
        scoreB: outcome === 'b' ? 1 : 0,
        at: hoursAgo(ctx.now, 8 - boardCounter),
      });
      results.push(res);
      const conf = await confirmRepo.create({
        resultId: res.id,
        tournamentId: tournament.id,
        confirmerSub: pairing.sideBSub,
        agrees: true,
        at: hoursAgo(ctx.now, 7 - boardCounter),
      });
      confirms.push(conf);
    } else if (boardCounter <= 4) {
      const reporterSub =
        pairing.sideASub === 'demo-admin' || pairing.sideASub === 'demo-user'
          ? pairing.sideBSub
          : pairing.sideASub;
      const res = await resultRepo.create({
        pairingId: pairing.id,
        tournamentId: tournament.id,
        reporterSub,
        outcome: boardCounter === 3 ? 'a' : 'draw',
        scoreA: boardCounter === 3 ? 1 : 0,
        scoreB: 0,
        at: hoursAgo(ctx.now, 3),
      });
      results.push(res);
    }
  }
}
