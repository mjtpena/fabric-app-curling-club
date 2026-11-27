import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export const limits = {
  tournamentName: { min: 3, max: 60 },
  gameName: { min: 1, max: 30 },
  personName: { min: 1, max: 100 },
  sub: { min: 1, max: 120 },
  reason: { max: 200 },
} as const;

export type TournamentStatus = 'signup' | 'running' | 'finished';
export type ResultOutcome = 'a' | 'b' | 'draw';

export interface Tournament {
  id: string;
  name: string;
  game: string;
  rounds: number;
  organiserSub: string;
  status: TournamentStatus;
}

export interface Entrant {
  id: string;
  tournamentId: string;
  organiserSub: string;
  personSub: string;
  personName: string;
  startRating: number;
  withdrawn: boolean;
}

export interface Pairing {
  id: string;
  tournamentId: string;
  organiserSub: string;
  round: number;
  board: number;
  sideASub: string;
  sideBSub: string | null;
  reason: string | null;
}

export interface Result {
  id: string;
  pairingId: string;
  tournamentId: string;
  reporterSub: string;
  outcome: ResultOutcome;
  scoreA: number | null;
  scoreB: number | null;
  at: string;
}

export interface Confirm {
  id: string;
  resultId: string;
  tournamentId: string;
  confirmerSub: string;
  agrees: boolean;
  at: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Tournament: Tournament;
  Entrant: Entrant;
  Pairing: Pairing;
  Result: Result;
  Confirm: Confirm;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Tournament: {
    name: 'Tournament',
    fields: { id: 'uuid', name: 'text', game: 'text', rounds: 'int', organiserSub: 'text', status: 'text' },
  },
  Entrant: {
    name: 'Entrant',
    fields: {
      id: 'uuid',
      tournamentId: 'uuid',
      organiserSub: 'text',
      personSub: 'text',
      personName: 'text',
      startRating: 'int',
      withdrawn: 'bool',
    },
  },
  Pairing: {
    name: 'Pairing',
    fields: {
      id: 'uuid',
      tournamentId: 'uuid',
      organiserSub: 'text',
      round: 'int',
      board: 'int',
      sideASub: 'text',
      sideBSub: 'text',
      reason: 'text',
    },
  },
  Result: {
    name: 'Result',
    fields: {
      id: 'uuid',
      pairingId: 'uuid',
      tournamentId: 'uuid',
      reporterSub: 'text',
      outcome: 'text',
      scoreA: 'int',
      scoreB: 'int',
      at: 'date',
    },
  },
  Confirm: {
    name: 'Confirm',
    fields: {
      id: 'uuid',
      resultId: 'uuid',
      tournamentId: 'uuid',
      confirmerSub: 'text',
      agrees: 'bool',
      at: 'date',
    },
  },
};
