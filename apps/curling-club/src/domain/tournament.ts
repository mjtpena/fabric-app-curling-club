import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';

import type { Confirm, Entrant, Pairing, Result, ResultOutcome, Schema, Tournament } from '../model';
import { RULES_CONFIG } from './config';
import { computeTournamentState, pairSwissRound, type TournamentState } from './rules';

export interface ClubBundle {
  tournament: Tournament | null;
  entrants: Entrant[];
  pairings: Pairing[];
  results: Result[];
  confirms: Confirm[];
  state: TournamentState;
}

export async function loadClubBundle(store: DataStore<Schema>): Promise<ClubBundle> {
  const [tournaments, entrants, pairings, results, confirms] = await Promise.all([
    store.repo('Tournament').list(),
    store.repo('Entrant').list(),
    store.repo('Pairing').list(),
    store.repo('Result').list(),
    store.repo('Confirm').list(),
  ]);
  const tournament = tournaments[0] ?? null;
  const tid = tournament?.id;
  const tEntrants = tid ? entrants.filter((e) => e.tournamentId === tid) : [];
  const tPairings = tid ? pairings.filter((p) => p.tournamentId === tid) : [];
  const tResults = tid ? results.filter((r) => r.tournamentId === tid) : [];
  const tConfirms = tid ? confirms.filter((c) => c.tournamentId === tid) : [];
  const state = computeTournamentState(tEntrants, tPairings, tResults, tConfirms);
  return {
    tournament,
    entrants: tEntrants,
    pairings: tPairings,
    results: tResults,
    confirms: tConfirms,
    state,
  };
}

export async function reportResult(
  store: DataStore<Schema>,
  actorSub: string,
  pairing: Pairing,
  outcome: ResultOutcome,
  scoreA: number | null,
  scoreB: number | null,
): Promise<Result> {
  if (!pairing.sideBSub) {
    throw new RuleError('A bye pairing cannot have a reported result.');
  }
  if (actorSub !== pairing.sideASub && actorSub !== pairing.sideBSub && actorSub !== pairing.organiserSub) {
    throw new PermissionError('Only a player in this pairing or the organiser can report a result.');
  }
  return store.repo('Result').create({
    pairingId: pairing.id,
    tournamentId: pairing.tournamentId,
    reporterSub: actorSub,
    outcome,
    scoreA,
    scoreB,
    at: new Date().toISOString(),
  });
}

export async function confirmResult(
  store: DataStore<Schema>,
  actorSub: string,
  pairing: Pairing,
  result: Result,
  agrees: boolean,
): Promise<Confirm> {
  if (actorSub === result.reporterSub) {
    throw new RuleError('You cannot confirm your own reported result; the opponent or organiser must confirm.');
  }
  const isOpponent = actorSub === pairing.sideASub || actorSub === pairing.sideBSub;
  const isOrganiser = actorSub === pairing.organiserSub;
  if (!isOpponent && !isOrganiser) {
    throw new PermissionError('Only the opponent or the organiser can confirm this result.');
  }
  return store.repo('Confirm').create({
    resultId: result.id,
    tournamentId: pairing.tournamentId,
    confirmerSub: actorSub,
    agrees,
    at: new Date().toISOString(),
  });
}

export async function generateNextRound(
  store: DataStore<Schema>,
  actorSub: string,
  isAdmin: boolean,
  bundle: ClubBundle,
): Promise<Pairing[]> {
  if (!bundle.tournament) throw new RuleError('No active tournament.');
  if (!isAdmin && actorSub !== bundle.tournament.organiserSub) {
    throw new PermissionError('Only the organiser can draw the next round.');
  }
  const nextRound = bundle.state.currentRound + 1;
  if (nextRound > bundle.tournament.rounds) {
    throw new RuleError(`Tournament is configured for ${bundle.tournament.rounds} rounds.`);
  }
  const proposed = pairSwissRound(bundle.state.standings, bundle.pairings);
  const created: Pairing[] = [];
  const pairingRepo = store.repo('Pairing');
  for (const p of proposed) {
    const row = await pairingRepo.create({
      tournamentId: bundle.tournament.id,
      organiserSub: bundle.tournament.organiserSub,
      round: nextRound,
      board: p.board,
      sideASub: p.sideASub,
      sideBSub: p.sideBSub,
      reason: p.reason,
    });
    created.push(row);
  }
  return created;
}

export async function addEntrant(
  store: DataStore<Schema>,
  actorSub: string,
  isAdmin: boolean,
  tournament: Tournament,
  personName: string,
  startRating: number,
): Promise<Entrant> {
  if (!isAdmin && actorSub !== tournament.organiserSub) {
    throw new PermissionError('Only the organiser can add entrants.');
  }
  const trimmed = personName.trim();
  if (trimmed.length < 2) throw new RuleError('Player name must be at least 2 characters.');
  if (startRating < RULES_CONFIG.minRating || startRating > RULES_CONFIG.maxRating) {
    throw new RuleError(`Rating must be between ${RULES_CONFIG.minRating} and ${RULES_CONFIG.maxRating}.`);
  }
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return store.repo('Entrant').create({
    tournamentId: tournament.id,
    organiserSub: tournament.organiserSub,
    personSub: `player-${slug}-${Math.round(startRating)}`,
    personName: trimmed,
    startRating: Math.round(startRating),
    withdrawn: false,
  });
}

export async function setEntrantWithdrawn(
  store: DataStore<Schema>,
  actorSub: string,
  isAdmin: boolean,
  entrant: Entrant,
  withdrawn: boolean,
): Promise<Entrant> {
  if (!isAdmin && actorSub !== entrant.organiserSub) {
    throw new PermissionError('Only the organiser can update withdrawal status.');
  }
  return store.repo('Entrant').update(entrant.id, { withdrawn });
}

export async function updateTournamentRounds(
  store: DataStore<Schema>,
  actorSub: string,
  isAdmin: boolean,
  tournament: Tournament,
  rounds: number,
): Promise<Tournament> {
  if (!isAdmin && actorSub !== tournament.organiserSub) {
    throw new PermissionError('Only the organiser can change the round count.');
  }
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 12) {
    throw new RuleError('Rounds must be an integer between 1 and 12.');
  }
  return store.repo('Tournament').update(tournament.id, { rounds });
}
