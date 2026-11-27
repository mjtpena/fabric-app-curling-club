import { describe, expect, it } from 'vitest';

import type { Confirm, Entrant, Pairing, Result } from '../model';
import {
  computeTournamentState,
  eloDelta,
  expectedScore,
  isUpsetScore,
  kFactor,
  pairSwissRound,
  recommendedRounds,
} from './rules';

function makeEntrant(idx: number, rating: number, withdrawn = false): Entrant {
  return {
    id: `e-${idx}`,
    tournamentId: 't-1',
    organiserSub: 'org',
    personSub: `p-${idx}`,
    personName: `Player ${idx}`,
    startRating: rating,
    withdrawn,
  };
}

describe('Curling Club domain rules', () => {
  it('Rule 5: recommendedRounds returns ceil(log2(n))', () => {
    expect(recommendedRounds(1)).toBe(0);
    expect(recommendedRounds(2)).toBe(1);
    expect(recommendedRounds(8)).toBe(3);
    expect(recommendedRounds(12)).toBe(4);
    expect(recommendedRounds(14)).toBe(4);
    expect(recommendedRounds(16)).toBe(4);
    expect(recommendedRounds(17)).toBe(5);
  });

  it('Rule 3: Elo formula matches 1500 beating 1300 -> K * (1 - 0.76)', () => {
    const exp = expectedScore(1500, 1300);
    expect(exp).toBeCloseTo(0.7597, 3);
    expect(kFactor(0)).toBe(40);
    expect(kFactor(9)).toBe(40);
    expect(kFactor(10)).toBe(20);

    const deltaNew = eloDelta(1500, 1300, 1, 0);
    expect(deltaNew).toBeCloseTo(40 * (1 - exp), 4);
    const deltaEst = eloDelta(1500, 1300, 1, 10);
    expect(deltaEst).toBeCloseTo(20 * (1 - exp), 4);
  });

  it('Upset detection flags results beating expected score by > 0.30', () => {
    // 1300 beating 1500 has expected ~0.24, actual 1.0 -> delta 0.76 > 0.30
    expect(isUpsetScore(1, expectedScore(1300, 1500))).toBe(true);
    // 1500 beating 1300 has expected ~0.76, actual 1.0 -> delta 0.24 <= 0.30
    expect(isUpsetScore(1, expectedScore(1500, 1300))).toBe(false);
  });

  it('Rule 1 (AC1): Swiss pairing over 11 players never repeats opponents and assigns bye to player without one', () => {
    const entrants = Array.from({ length: 11 }, (_, i) => makeEntrant(i + 1, 1700 - i * 40));
    const pairings: Pairing[] = [];
    const results: Result[] = [];
    const confirms: Confirm[] = [];
    const seenPairs = new Set<string>();
    const byeRecipients = new Set<string>();

    for (let round = 1; round <= 4; round++) {
      const state = computeTournamentState(entrants, pairings, results, confirms);
      const proposed = pairSwissRound(state.standings, pairings);
      expect(proposed.length).toBe(6); // 5 boards + 1 bye

      const byes = proposed.filter((p) => p.sideBSub === null);
      expect(byes.length).toBe(1);
      const byeSub = byes[0].sideASub;
      expect(byeRecipients.has(byeSub)).toBe(false);
      byeRecipients.add(byeSub);

      proposed.forEach((p, idx) => {
        const pid = `p-${round}-${idx}`;
        pairings.push({
          id: pid,
          tournamentId: 't-1',
          organiserSub: 'org',
          round,
          board: p.board,
          sideASub: p.sideASub,
          sideBSub: p.sideBSub,
          reason: p.reason,
        });
        if (p.sideBSub) {
          const key = [p.sideASub, p.sideBSub].sort().join('|');
          expect(seenPairs.has(key)).toBe(false);
          seenPairs.add(key);

          // Simulate confirmed outcome
          const rid = `r-${round}-${idx}`;
          results.push({
            id: rid,
            pairingId: pid,
            tournamentId: 't-1',
            reporterSub: p.sideASub,
            outcome: idx % 3 === 0 ? 'b' : 'a',
            scoreA: 1,
            scoreB: 0,
            at: `2026-12-0${round}T12:00:00Z`,
          });
          confirms.push({
            id: `c-${round}-${idx}`,
            resultId: rid,
            tournamentId: 't-1',
            confirmerSub: p.sideBSub,
            agrees: true,
            at: `2026-12-0${round}T12:05:00Z`,
          });
        }
      });
    }
  });

  it('Rule 2 (AC2): Unconfirmed results are not counted in points or Elo', () => {
    const entrants = [makeEntrant(1, 1500), makeEntrant(2, 1300)];
    const pairings: Pairing[] = [
      { id: 'p-1', tournamentId: 't-1', organiserSub: 'org', round: 1, board: 1, sideASub: 'p-1', sideBSub: 'p-2', reason: null },
    ];
    const results: Result[] = [
      { id: 'r-1', pairingId: 'p-1', tournamentId: 't-1', reporterSub: 'p-1', outcome: 'a', scoreA: 1, scoreB: 0, at: '2026-12-01T12:00:00Z' },
    ];

    const beforeConfirm = computeTournamentState(entrants, pairings, results, []);
    expect(beforeConfirm.bySub.get('p-1')?.points).toBe(0);
    expect(beforeConfirm.bySub.get('p-1')?.rating).toBe(1500);
    expect(beforeConfirm.resolvedPairings[0].status).toBe('pending');

    const confirms: Confirm[] = [
      { id: 'c-1', resultId: 'r-1', tournamentId: 't-1', confirmerSub: 'p-2', agrees: true, at: '2026-12-01T12:05:00Z' },
    ];
    const afterConfirm = computeTournamentState(entrants, pairings, results, confirms);
    expect(afterConfirm.bySub.get('p-1')?.points).toBe(1);
    expect(afterConfirm.bySub.get('p-1')?.rating).toBeCloseTo(1500 + 40 * (1 - expectedScore(1500, 1300)), 4);
  });

  it('Rule 4 (AC4): Equal points are ordered by Buchholz cut-1', () => {
    const entrants = [
      makeEntrant(1, 1500),
      makeEntrant(2, 1500),
      makeEntrant(3, 1400),
      makeEntrant(4, 1400),
    ];
    // Round 1: p-1 beats p-3, p-2 beats p-4
    // Round 2: p-3 beats p-4 (so p-3 has 1 pt, p-4 has 0 pts); p-1 draws p-2
    // Both p-1 and p-2 have 1.5 pts; p-1 played p-3(1) and p-2(1.5) -> BH cut-1 = 1.5
    // p-2 played p-4(0) and p-1(1.5) -> BH cut-1 = 1.5... let's add round 1+2 with clear BH cut-1 difference:
    // Actually: p-1 beats p-3, p-2 beats p-4; round 2: p-3 beats p-2, p-1 loses to p-4 -> everyone 1 pt
    // Better: 6 players, p-1 and p-2 both 1.0 pt, p-1's opponents have higher scores than p-2's opponents.
    const e6 = [1, 2, 3, 4, 5, 6].map((n) => makeEntrant(n, 1400));
    const pairings: Pairing[] = [
      // Round 1
      { id: 'p1', tournamentId: 't-1', organiserSub: 'org', round: 1, board: 1, sideASub: 'p-1', sideBSub: 'p-3', reason: null },
      { id: 'p2', tournamentId: 't-1', organiserSub: 'org', round: 1, board: 2, sideASub: 'p-2', sideBSub: 'p-4', reason: null },
      { id: 'p3', tournamentId: 't-1', organiserSub: 'org', round: 1, board: 3, sideASub: 'p-5', sideBSub: 'p-6', reason: null },
      // Round 2
      { id: 'p4', tournamentId: 't-1', organiserSub: 'org', round: 2, board: 1, sideASub: 'p-1', sideBSub: 'p-5', reason: null },
      { id: 'p5', tournamentId: 't-1', organiserSub: 'org', round: 2, board: 2, sideASub: 'p-2', sideBSub: 'p-6', reason: null },
      { id: 'p6', tournamentId: 't-1', organiserSub: 'org', round: 2, board: 3, sideASub: 'p-3', sideBSub: 'p-4', reason: null },
    ];
    // Outcomes:
    // R1: p-1 beats p-3; p-2 beats p-4; p-5 beats p-6
    // R2: p-5 beats p-1 (p-5=2, p-1=1); p-6 beats p-2 (p-6=1, p-2=1); p-3 beats p-4 (p-3=1, p-4=0)
    // p-1 (1 pt) played p-3 (1) & p-5 (2) -> BH cut-1 = 2
    // p-2 (1 pt) played p-4 (0) & p-6 (1) -> BH cut-1 = 1
    const outcomes: Array<[string, 'a' | 'b']> = [
      ['p1', 'a'], ['p2', 'a'], ['p3', 'a'],
      ['p4', 'b'], ['p5', 'b'], ['p6', 'a'],
    ];
    const results: Result[] = outcomes.map(([pid, out], i) => ({
      id: `r-${i}`,
      pairingId: pid,
      tournamentId: 't-1',
      reporterSub: 'p-1',
      outcome: out,
      scoreA: 1,
      scoreB: 0,
      at: `2026-12-01T1${i}:00:00Z`,
    }));
    const confirms: Confirm[] = outcomes.map((_, i) => ({
      id: `c-${i}`,
      resultId: `r-${i}`,
      tournamentId: 't-1',
      confirmerSub: 'p-2',
      agrees: true,
      at: `2026-12-01T1${i}:05:00Z`,
    }));

    const state = computeTournamentState(e6, pairings, results, confirms);
    const p1 = state.bySub.get('p-1')!;
    const p2 = state.bySub.get('p-2')!;
    expect(p1.points).toBe(1);
    expect(p2.points).toBe(1);
    expect(p1.buchholzCut1).toBe(2);
    expect(p2.buchholzCut1).toBe(1);
    expect(p1.rank).toBeLessThan(p2.rank);
    void entrants;
  });
});
