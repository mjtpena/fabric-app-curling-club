/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Organiser' },
  { sub: 'demo-user', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Player' },
];

export const config: AppConfig<Schema> = {
  appId: 'curling-club',
  title: 'Curling Club',
  tagline: 'Office Swiss Tournament',
  accent: 'slate',
  logoPaths: [
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
    'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z',
    'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M12 2v4M12 18v4M2 12h4M18 12h4',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'House', end: true },
    { to: '/draw', label: 'Draw' },
    { to: '/scoreboard', label: 'Scoreboard' },
    { to: '/rink', label: 'Rink' },
    { to: '/sweep', label: 'Sweep' },
    { to: '/standings', label: 'Standings' },
    { to: '/about', label: 'About' },
  ],
};
