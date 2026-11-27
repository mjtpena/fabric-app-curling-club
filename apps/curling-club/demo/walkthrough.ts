import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  app: 'curling-club',
  title: 'Curling Club — Office Swiss Tournament',
  scenes: [
    {
      name: 'house',
      path: '/',
      persona: 'Alex Rivera',
      say: 'Winter office tournaments usually stall after round one. Curling Club runs a Swiss-system tournament on a curling house.',
      pauseMs: 1200,
    },
    {
      name: 'lenses',
      say: 'Each granite stone is an entrant, positioned from the button by rating rank. Switching to Points or Upsets slides the stones across the ice.',
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Points/ }).click();
        await page.waitForTimeout(600);
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Upsets/ }).click();
      },
      pauseMs: 900,
    },
    {
      name: 'today-focus',
      say: 'The Today panel surfaces boards awaiting confirmation, overdue games, and upsets with chalk marks.',
      act: async (page) => {
        await page.getByRole('button', { name: /Confirm Board/ }).first().click();
      },
      pauseMs: 900,
    },
    {
      name: 'view-as',
      say: 'Switching the view to Player highlights your own stone and active pairing.',
      act: async (page) => {
        await page.getByRole('radio', { name: 'Player' }).click();
      },
      pauseMs: 800,
    },
    {
      name: 'scoreboard',
      path: '/scoreboard',
      persona: 'Alex Rivera',
      say: 'On the Scoreboard, results only count toward points and Elo after the opponent confirms.',
      act: async (page) => {
        await page.getByRole('button', { name: 'Confirm', exact: true }).first().click();
      },
      pauseMs: 1000,
    },
    {
      name: 'rink-warning',
      path: '/rink',
      persona: 'Alex Rivera',
      say: 'In the Rink, setting fewer rounds than ceil(log2 N) triggers the recommended rounds warning.',
      act: async (page) => {
        await page.getByLabel('Total rounds').fill('3');
        await page.getByRole('button', { name: 'Save rounds' }).click();
      },
      pauseMs: 1000,
    },
    {
      name: 'standings',
      path: '/standings',
      persona: 'Alex Rivera',
      say: 'Standings stay in lockstep with the House, complete with Buchholz cut-1 and Sonneborn–Berger tiebreaks.',
      pauseMs: 1000,
    },
  ],
};
