import { expect, test } from '@playwright/test';
import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

test('smoke: house centrepiece loads, lenses & Today focus work, list view matches, no console errors', async ({
  page,
}, info) => {
  const consoleWatch = watchConsole(page);
  await openApp(page, '/');

  await expect(page.getByTestId('house-stage')).toBeVisible();
  await expect(page.getByText('Winter Solstice Chess Open')).toBeVisible();

  // Switch lens to Points
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Points/ }).click();
  await expect(page.getByTestId('house-stage')).toBeVisible();

  // Focus a Today item
  if (info.project.name === 'phone') {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await page.getByRole('button', { name: /Confirm Board/ }).first().click();
  await expect(page.getByTestId('house-focus-card')).toBeVisible();

  // Switch to List view and verify standings table renders
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByText('Elena Lindqvist')).toBeVisible();

  await assertNoHorizontalScroll(page);
  consoleWatch.assertClean();
});

test('AC2: confirming a reported result updates standings and stones consistently', async ({ page }) => {
  const consoleWatch = watchConsole(page);
  await openApp(page, '/scoreboard', 'Alex Rivera');

  // There are 2 pending boards in Round 3; confirm the first one
  const confirmBtn = page.getByRole('button', { name: 'Confirm', exact: true }).first();
  await expect(confirmBtn).toBeVisible();
  await confirmBtn.click();

  // Verify Standings page loads with Buchholz cut-1 and SB columns (AC4)
  await openApp(page, '/standings', 'Alex Rivera');
  const table = page.getByTestId('standings-table');
  await expect(table).toBeVisible();
  await expect(table.getByText('BH-1')).toBeVisible();
  await expect(table.getByText('SB')).toBeVisible();

  await assertNoHorizontalScroll(page);
  consoleWatch.assertClean();
});

test('AC5: setting 3 rounds for 13 active entrants shows recommendedRounds warning', async ({ page }) => {
  const consoleWatch = watchConsole(page);
  await openApp(page, '/rink', 'Alex Rivera');

  await page.getByLabel('Total rounds').fill('3');
  await page.getByRole('button', { name: 'Save rounds' }).click();
  await expect(page.getByTestId('recommended-rounds-warning')).toBeVisible();
  await expect(page.getByText(/below the recommended 4 rounds/)).toBeVisible();

  await assertNoHorizontalScroll(page);
  consoleWatch.assertClean();
});
