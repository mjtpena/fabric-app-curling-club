import type { Confirm, Entrant, Pairing, Result, ResultOutcome } from '../model';
import { RULES_CONFIG } from './config';

export type PairingStatus = 'bye' | 'open' | 'pending' | 'confirmed' | 'disputed';

export interface ResolvedPairing {
  pairing: Pairing;
  status: PairingStatus;
  latestResult: Result | null;
  confirm: Confirm | null;
  expectedA: number | null;
  deltaA: number | null;
  deltaB: number | null;
  isUpset: boolean;
  upsetWinnerSub: string | null;
}

export interface StandingRow {
  entrant: Entrant;
  rank: number;
  points: number;
  buchholzCut1: number;
  sonnebornBerger: number;
  rating: number;
  ratingDelta: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  gamesPlayed: number;
  opponents: string[];
  hadBye: boolean;
  upsetCount: number;
  roundRanks: Record<number, number>;
  roundRatings: Record<number, number>;
}

export interface ProposedPairing {
  board: number;
  sideASub: string;
  sideBSub: string | null;
  reason: string;
}

export interface TournamentState {
  currentRound: number;
  resolvedPairings: ResolvedPairing[];
  standings: StandingRow[];
  bySub: Map<string, StandingRow>;
  upsets: ResolvedPairing[];
}

/** Rule 5: Minimum rounds for a unique unbeaten leader. */
export function recommendedRounds(entrantCount: number): number {
  if (entrantCount <= 1) return 0;
  return Math.ceil(Math.log2(entrantCount));
}

/** Board index (1-based) to letter chip A..Z */
export function boardLetter(board: number): string {
  const idx = Math.max(1, board) - 1;
  return String.fromCharCode(65 + (idx % 26));
}

/** Rule 3: Expected score for player A against player B. */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / RULES_CONFIG.eloDivisor));
}

/** Rule 3: K-factor is 40 for first 10 games (0..9 prior games), 20 after. */
export function kFactor(priorGames: number): number {
  return priorGames < RULES_CONFIG.kFactorThresholdGames
    ? RULES_CONFIG.kFactorNew
    : RULES_CONFIG.kFactorEstablished;
}

/** Rule 3: Elo delta for a single game. */
export function eloDelta(ratingA: number, ratingB: number, actualScoreA: number, priorGamesA: number): number {
  const exp = expectedScore(ratingA, ratingB);
  const k = kFactor(priorGamesA);
  return k * (actualScoreA - exp);
}

/** Upset detection: a player beats expected score by > 0.30. */
export function isUpsetScore(actual: number, expected: number): boolean {
  return actual - expected > RULES_CONFIG.upsetDeltaThreshold;
}

/** Resolve latest result & confirmation status for a pairing. */
export function resolvePairingOutcome(
  pairing: Pairing,
  results: Result[],
  confirms: Confirm[],
): { status: PairingStatus; latestResult: Result | null; confirm: Confirm | null } {
  if (!pairing.sideBSub) {
    return { status: 'bye', latestResult: null, confirm: null };
  }
  const pResults = results
    .filter((r) => r.pairingId === pairing.id)
    .sort((a, b) => a.at.localeCompare(b.at));
  if (pResults.length === 0) {
    return { status: 'open', latestResult: null, confirm: null };
  }
  const latestResult = pResults[pResults.length - 1];
  const rConfirms = confirms
    .filter((c) => c.resultId === latestResult.id)
    .sort((a, b) => a.at.localeCompare(b.at));
  if (rConfirms.length === 0) {
    return { status: 'pending', latestResult, confirm: null };
  }
  const confirm = rConfirms[rConfirms.length - 1];
  return {
    status: confirm.agrees ? 'confirmed' : 'disputed',
    latestResult,
    confirm,
  };
}

function outcomeToScores(outcome: ResultOutcome): [number, number] {
  if (outcome === 'a') return [RULES_CONFIG.pointsWin, RULES_CONFIG.pointsLoss];
  if (outcome === 'b') return [RULES_CONFIG.pointsLoss, RULES_CONFIG.pointsWin];
  return [RULES_CONFIG.pointsDraw, RULES_CONFIG.pointsDraw];
}

/**
 * Compute full tournament standings, Elo replay in round order, Buchholz cut-1,
 * Sonneborn–Berger, head-to-head, and round-by-round ghosts.
 */
export function computeTournamentState(
  entrants: Entrant[],
  pairings: Pairing[],
  results: Result[],
  confirms: Confirm[],
  hypotheticalOutcomes?: Map<string, ResultOutcome>,
): TournamentState {
  const currentRound = pairings.reduce((max, p) => Math.max(max, p.round), 0);
  const ratings = new Map<string, number>();
  const gamesPlayed = new Map<string, number>();
  const points = new Map<string, number>();
  const wins = new Map<string, number>();
  const draws = new Map<string, number>();
  const losses = new Map<string, number>();
  const byes = new Map<string, number>();
  const opponents = new Map<string, string[]>();
  const hadBye = new Map<string, boolean>();
  const upsetCount = new Map<string, number>();
  const roundRatings = new Map<string, Record<number, number>>();
  const roundRanks = new Map<string, Record<number, number>>();
  // Head-to-head: key `${subA}|${subB}` -> net score of subA vs subB
  const h2h = new Map<string, number>();
  // For Sonneborn-Berger: list of { oppSub: string | null, score: number }
  const matchLog = new Map<string, Array<{ oppSub: string | null; score: number }>>();

  for (const e of entrants) {
    ratings.set(e.personSub, e.startRating);
    gamesPlayed.set(e.personSub, 0);
    points.set(e.personSub, 0);
    wins.set(e.personSub, 0);
    draws.set(e.personSub, 0);
    losses.set(e.personSub, 0);
    byes.set(e.personSub, 0);
    opponents.set(e.personSub, []);
    hadBye.set(e.personSub, false);
    upsetCount.set(e.personSub, 0);
    roundRatings.set(e.personSub, { 0: e.startRating });
    roundRanks.set(e.personSub, {});
    matchLog.set(e.personSub, []);
  }

  const rounds = Array.from(new Set(pairings.map((p) => p.round))).sort((a, b) => a - b);
  const resolvedPairings: ResolvedPairing[] = [];

  for (const r of rounds) {
    const roundPairings = pairings
      .filter((p) => p.round === r)
      .sort((a, b) => a.board - b.board);

    // Snapshot start-of-round ratings & prior games so all games in a round update together (Rule 3)
    const startRatings = new Map(ratings);
    const startGames = new Map(gamesPlayed);
    const pendingDeltas = new Map<string, number>();

    for (const p of roundPairings) {
      const resolved = resolvePairingOutcome(p, results, confirms);
      const hypo = hypotheticalOutcomes?.get(p.id);
      const effectiveStatus: PairingStatus =
        resolved.status === 'confirmed' || resolved.status === 'bye'
          ? resolved.status
          : hypo
            ? 'confirmed'
            : resolved.status;

      if (!p.sideBSub) {
        // Bye: counts as 1 point (Rule 2) and virtual opponent with own score (Rule 4)
        points.set(p.sideASub, (points.get(p.sideASub) ?? 0) + RULES_CONFIG.pointsBye);
        byes.set(p.sideASub, (byes.get(p.sideASub) ?? 0) + 1);
        hadBye.set(p.sideASub, true);
        matchLog.get(p.sideASub)?.push({ oppSub: null, score: RULES_CONFIG.pointsBye });
        resolvedPairings.push({
          pairing: p,
          status: 'bye',
          latestResult: null,
          confirm: null,
          expectedA: null,
          deltaA: null,
          deltaB: null,
          isUpset: false,
          upsetWinnerSub: null,
        });
        continue;
      }

      const rA = startRatings.get(p.sideASub) ?? RULES_CONFIG.defaultRating;
      const rB = startRatings.get(p.sideBSub) ?? RULES_CONFIG.defaultRating;
      const expA = expectedScore(rA, rB);
      const expB = 1 - expA;

      const outcome: ResultOutcome | null =
        resolved.status === 'confirmed' && resolved.latestResult
          ? resolved.latestResult.outcome
          : hypo ?? null;

      if (effectiveStatus === 'confirmed' && outcome) {
        const [sA, sB] = outcomeToScores(outcome);
        points.set(p.sideASub, (points.get(p.sideASub) ?? 0) + sA);
        points.set(p.sideBSub, (points.get(p.sideBSub) ?? 0) + sB);

        if (outcome === 'a') {
          wins.set(p.sideASub, (wins.get(p.sideASub) ?? 0) + 1);
          losses.set(p.sideBSub, (losses.get(p.sideBSub) ?? 0) + 1);
        } else if (outcome === 'b') {
          losses.set(p.sideASub, (losses.get(p.sideASub) ?? 0) + 1);
          wins.set(p.sideBSub, (wins.get(p.sideBSub) ?? 0) + 1);
        } else {
          draws.set(p.sideASub, (draws.get(p.sideASub) ?? 0) + 1);
          draws.set(p.sideBSub, (draws.get(p.sideBSub) ?? 0) + 1);
        }

        opponents.get(p.sideASub)?.push(p.sideBSub);
        opponents.get(p.sideBSub)?.push(p.sideASub);
        matchLog.get(p.sideASub)?.push({ oppSub: p.sideBSub, score: sA });
        matchLog.get(p.sideBSub)?.push({ oppSub: p.sideASub, score: sB });

        const keyAB = `${p.sideASub}|${p.sideBSub}`;
        const keyBA = `${p.sideBSub}|${p.sideASub}`;
        h2h.set(keyAB, (h2h.get(keyAB) ?? 0) + (sA - sB));
        h2h.set(keyBA, (h2h.get(keyBA) ?? 0) + (sB - sA));

        const gA = startGames.get(p.sideASub) ?? 0;
        const gB = startGames.get(p.sideBSub) ?? 0;
        const dA = eloDelta(rA, rB, sA, gA);
        const dB = eloDelta(rB, rA, sB, gB);
        pendingDeltas.set(p.sideASub, (pendingDeltas.get(p.sideASub) ?? 0) + dA);
        pendingDeltas.set(p.sideBSub, (pendingDeltas.get(p.sideBSub) ?? 0) + dB);
        gamesPlayed.set(p.sideASub, gA + 1);
        gamesPlayed.set(p.sideBSub, gB + 1);

        const upsetA = isUpsetScore(sA, expA);
        const upsetB = isUpsetScore(sB, expB);
        const isUpset = upsetA || upsetB;
        const upsetWinnerSub = upsetA ? p.sideASub : upsetB ? p.sideBSub : null;
        if (upsetWinnerSub) {
          upsetCount.set(upsetWinnerSub, (upsetCount.get(upsetWinnerSub) ?? 0) + 1);
        }

        resolvedPairings.push({
          pairing: p,
          status: resolved.status === 'confirmed' ? 'confirmed' : resolved.status,
          latestResult: resolved.latestResult,
          confirm: resolved.confirm,
          expectedA: expA,
          deltaA: dA,
          deltaB: dB,
          isUpset,
          upsetWinnerSub,
        });
      } else {
        // Still record opponents for pairing history? Only confirmed/scheduled pairings count as played so Swiss never repeats
        opponents.get(p.sideASub)?.push(p.sideBSub);
        opponents.get(p.sideBSub)?.push(p.sideASub);
        resolvedPairings.push({
          pairing: p,
          status: resolved.status,
          latestResult: resolved.latestResult,
          confirm: resolved.confirm,
          expectedA: expA,
          deltaA: null,
          deltaB: null,
          isUpset: false,
          upsetWinnerSub: null,
        });
      }
    }

    // Apply all Elo deltas for the round simultaneously
    for (const [sub, delta] of pendingDeltas.entries()) {
      ratings.set(sub, (ratings.get(sub) ?? RULES_CONFIG.defaultRating) + delta);
    }

    // Snapshot round ratings & provisional rating ranks for ghost trails
    const sortedByRating = [...entrants].sort(
      (a, b) => (ratings.get(b.personSub) ?? 0) - (ratings.get(a.personSub) ?? 0) || a.personSub.localeCompare(b.personSub),
    );
    sortedByRating.forEach((e, idx) => {
      const rr = roundRatings.get(e.personSub);
      if (rr) rr[r] = Math.round(ratings.get(e.personSub) ?? e.startRating);
      const rk = roundRanks.get(e.personSub);
      if (rk) rk[r] = idx + 1;
    });
  }

  // Compute Buchholz cut-1 and Sonneborn-Berger (Rule 4)
  const rows: StandingRow[] = entrants.map((e) => {
    const sub = e.personSub;
    const myPoints = points.get(sub) ?? 0;
    const log = matchLog.get(sub) ?? [];
    const oppScores = log.map((m) => (m.oppSub === null ? myPoints : (points.get(m.oppSub) ?? 0)));
    let buchholzCut1 = 0;
    if (oppScores.length > 1) {
      const sorted = [...oppScores].sort((a, b) => a - b);
      buchholzCut1 = sorted.slice(1).reduce((sum, v) => sum + v, 0);
    } else if (oppScores.length === 1) {
      buchholzCut1 = oppScores[0];
    }

    const sonnebornBerger = log.reduce((sum, m) => {
      const oppPts = m.oppSub === null ? myPoints : (points.get(m.oppSub) ?? 0);
      return sum + m.score * oppPts;
    }, 0);

    const curRating = ratings.get(sub) ?? e.startRating;

    return {
      entrant: e,
      rank: 0,
      points: myPoints,
      buchholzCut1,
      sonnebornBerger,
      rating: curRating,
      ratingDelta: curRating - e.startRating,
      wins: wins.get(sub) ?? 0,
      draws: draws.get(sub) ?? 0,
      losses: losses.get(sub) ?? 0,
      byes: byes.get(sub) ?? 0,
      gamesPlayed: gamesPlayed.get(sub) ?? 0,
      opponents: opponents.get(sub) ?? [],
      hadBye: hadBye.get(sub) ?? false,
      upsetCount: upsetCount.get(sub) ?? 0,
      roundRanks: roundRanks.get(sub) ?? {},
      roundRatings: roundRatings.get(sub) ?? {},
    };
  });

  // Sort standings: points desc, Buchholz cut-1 desc, Sonneborn-Berger desc, head-to-head desc, rating desc
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.buchholzCut1 !== a.buchholzCut1) return b.buchholzCut1 - a.buchholzCut1;
    if (b.sonnebornBerger !== a.sonnebornBerger) return b.sonnebornBerger - a.sonnebornBerger;
    const head = h2h.get(`${a.entrant.personSub}|${b.entrant.personSub}`) ?? 0;
    if (head !== 0) return -head;
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.entrant.personName.localeCompare(b.entrant.personName);
  });

  rows.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  const bySub = new Map(rows.map((r) => [r.entrant.personSub, r]));
  const upsets = resolvedPairings.filter((rp) => rp.isUpset);

  return {
    currentRound,
    resolvedPairings,
    standings: rows,
    bySub,
    upsets,
  };
}

/**
 * Rule 1: Dutch-style Swiss pairing.
 * - Active (non-withdrawn) entrants sorted by points desc, rating desc, personSub asc.
 * - If odd count: bye goes to the lowest-ranked player who has not had a bye yet.
 * - Within each score group, pair top half vs bottom half without repeating opponents;
 *   leftover floats down; backtracks if a group cannot be legally paired.
 */
export function pairSwissRound(
  standings: StandingRow[],
  existingPairings: Pairing[],
): ProposedPairing[] {
  const active = standings
    .filter((s) => !s.entrant.withdrawn)
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return a.entrant.personSub.localeCompare(b.entrant.personSub);
    });

  if (active.length === 0) return [];

  // Build played-against lookup from all existing pairings
  const played = new Map<string, Set<string>>();
  for (const s of active) played.set(s.entrant.personSub, new Set());
  for (const p of existingPairings) {
    if (p.sideBSub) {
      played.get(p.sideASub)?.add(p.sideBSub);
      played.get(p.sideBSub)?.add(p.sideASub);
    }
  }

  const havePlayed = (a: string, b: string) => played.get(a)?.has(b) ?? false;

  // Assign bye if odd number of active players
  let byePlayer: StandingRow | null = null;
  let pool = [...active];
  if (pool.length % 2 === 1) {
    // Lowest-ranked player who has not had a bye
    let byeIdx = -1;
    for (let i = pool.length - 1; i >= 0; i--) {
      if (!pool[i].hadBye) {
        byeIdx = i;
        break;
      }
    }
    if (byeIdx === -1) byeIdx = pool.length - 1;
    byePlayer = pool[byeIdx];
    pool = pool.filter((_, idx) => idx !== byeIdx);
  }

  // Dutch-style ordering with backtracking:
  // For a given remaining list sorted by (points desc, rating desc),
  // try pairing the first player with candidates starting from the middle of their score group
  // (top-half vs bottom-half), then other same-group players, then float-down players.
  function solve(remaining: StandingRow[]): Array<[StandingRow, StandingRow, string]> | null {
    if (remaining.length === 0) return [];
    const first = remaining[0];
    const sameGroup = remaining.filter((p, idx) => idx > 0 && p.points === first.points);
    const otherGroup = remaining.filter((p, idx) => idx > 0 && p.points !== first.points);

    // Dutch top-half vs bottom-half preference inside same score group
    const groupSize = sameGroup.length + 1;
    const halfOffset = Math.max(0, Math.floor(groupSize / 2) - 1);
    const orderedSame = [
      ...sameGroup.slice(halfOffset),
      ...sameGroup.slice(0, halfOffset),
    ];

    const candidates: Array<{ opp: StandingRow; reason: string }> = [
      ...orderedSame.map((opp) => ({
        opp,
        reason: `Top-half vs bottom-half in ${first.points.toFixed(1)}-pt group`,
      })),
      ...otherGroup.map((opp) => ({
        opp,
        reason: `Floated down from ${first.points.toFixed(1)}-pt group to ${opp.points.toFixed(1)}-pt group`,
      })),
    ];

    for (const { opp, reason } of candidates) {
      if (havePlayed(first.entrant.personSub, opp.entrant.personSub)) continue;
      const nextRemaining = remaining.filter(
        (p) => p.entrant.personSub !== first.entrant.personSub && p.entrant.personSub !== opp.entrant.personSub,
      );
      const rest = solve(nextRemaining);
      if (rest !== null) {
        return [[first, opp, reason], ...rest];
      }
    }
    return null;
  }

  const matched = solve(pool);
  const result: ProposedPairing[] = [];
  if (matched) {
    matched.forEach(([a, b, reason], idx) => {
      result.push({
        board: idx + 1,
        sideASub: a.entrant.personSub,
        sideBSub: b.entrant.personSub,
        reason,
      });
    });
  } else {
    // Fallback if graph is exhausted (more rounds than N-1)
    for (let i = 0; i < pool.length; i += 2) {
      result.push({
        board: i / 2 + 1,
        sideASub: pool[i].entrant.personSub,
        sideBSub: pool[i + 1].entrant.personSub,
        reason: 'Fallback pairing (all unique opponents exhausted)',
      });
    }
  }

  if (byePlayer) {
    result.push({
      board: result.length + 1,
      sideASub: byePlayer.entrant.personSub,
      sideBSub: null,
      reason: 'Bye — lowest-ranked player without a prior bye',
    });
  }

  return result;
}
