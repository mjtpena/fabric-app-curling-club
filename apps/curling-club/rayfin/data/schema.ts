import { AppMarker } from './AppMarker.js';
import { Confirm } from './Confirm.js';
import { Entrant } from './Entrant.js';
import { Pairing } from './Pairing.js';
import { Person } from './Person.js';
import { Result } from './Result.js';
import { Tournament } from './Tournament.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Tournament: Tournament;
  Entrant: Entrant;
  Pairing: Pairing;
  Result: Result;
  Confirm: Confirm;
};

export const schema = [Person, AppMarker, Tournament, Entrant, Pairing, Result, Confirm];
