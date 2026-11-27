# Curling Club (Office Tournament)

A Swiss-system office tournament with Elo ratings, opponent confirmation, and Buchholz cut-1 tiebreaks — staged on a top-down curling house where every entrant is a granite stone sliding toward the button.

![Screenshot](apps/curling-club/docs/screenshot.png)


## This repository

```text
apps/curling-club/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

Office chess and foosball tournaments usually fail the same way: knockouts send half the office home after one game, round robins take ten weeks, and reported scores get disputed. Curling Club implements Dutch-style Swiss pairing, Elo rating replay (`E = 1 / (1 + 10^((Rb - Ra)/400))`, `K = 40` for the first 10 games, `20` after), Buchholz cut-1 and Sonneborn–Berger tiebreaks, and the `ceil(log2 N)` recommended rounds check.

## What it looks like

The centrepiece (**The House**) is a top-down SVG curling sheet with fine pebble texture, muted curling rings, hog line, and board chips (A–F) at the foot of the sheet. Every entrant is a granite stone with a deterministic coloured handle; distance from the button encodes rank under five lenses (**Rating**, **Points**, **Buchholz**, **Round ghosts**, **Upsets**), with chalk marks on upsets (> 0.30 over expected score). Tools include **Draw**, **Scoreboard**, **Rink**, **Sweep** (what-if tool), and **Standings**, plus a full accessible **List** view fallback and reduced-motion support.

## Prerequisites

- Microsoft Fabric Apps workload enabled on a capacity workspace with Edit permission
- Node.js 20+

## Run locally

```bash
# At repo root
npm install

# Demo mode (in-memory seeded data + persona switcher)
cd apps/curling-club
npm run dev

# Connected to Fabric
npm run dev:fabric
```

## Deploy

```bash
npx rayfin up --workspace-id <id>
```

## Seed

```bash
npm run seed:fabric -- --admin-email you@org.com
```

The first persona (`Alex Rivera`, `Organiser`) is the admin; assign your email as organiser when seeding Fabric.

## How it works

| Entity | Purpose | Row-level security |
| --- | --- | --- |
| `Tournament` | Tournament metadata, game, round count, status | Read all authenticated; write `organiserSub` |
| `Entrant` | Player registration, starting Elo, withdrawal flag | Read all authenticated; write `organiserSub` |
| `Pairing` | Round, board, side A, optional side B (bye), reason | Read all authenticated; write `organiserSub` |
| `Result` | Append-only reported outcome and optional scores | Read all authenticated; create `reporterSub` |
| `Confirm` | Append-only opponent/organiser agreement or dispute | Read all authenticated; create `confirmerSub` |

Pure rules in `src/domain/rules.ts` compute Dutch Swiss pairings, Elo replay in round order, Buchholz cut-1, Sonneborn–Berger, and `recommendedRounds(n)`. Separation-of-duties (a reporter cannot confirm their own result) is enforced in `src/domain/tournament.ts`.

## Known limits

- The Rayfin policy DSL enforces `reporterSub` on `Result` creation and `confirmerSub` on `Confirm` creation, but cannot cross-reference `Result.reporterSub !== Confirm.confirmerSub` in SQL; this separation-of-duties check is enforced in `src/domain/tournament.ts`.
- Organiser dispute overrides are enforced in domain functions.

## Later

- Multi-tournament archive and season-long rating carryover.
- QR code board check-in for in-person lunch-hour rounds.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 7.9 – Curling Club

**Blurb:** Run fair office chess, table tennis, or foosball tournaments without knockout eliminations or disputed scores. Curling Club pairs every round with Dutch-style Swiss rules, requires opponent confirmation before points or Elo update, and breaks ties with Buchholz cut-1 and Sonneborn–Berger. Watch granite stones slide toward the button on an interactive curling house, explore round-by-round ghosts and upset chalk marks, and test what-if outcomes in Sweep. Built with Fabric Apps for AI at Work.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
