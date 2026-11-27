import { test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ENABLED = Boolean(process.env.SCREENSHOTS);

test.describe('Curling Club redesign screenshots', () => {
  test.skip(!ENABLED, 'Set SCREENSHOTS=1 to capture screenshots');

  test('desktop light stage, lens, and tool', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });

    await openApp(page, '/', 'Alex Rivera');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/redesign/desktop-light-stage.png' });

    // Lens: Upsets
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Upsets/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/redesign/desktop-lens.png' });

    // Tool: Scoreboard
    await page.getByRole('link', { name: 'Scoreboard' }).first().click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/redesign/desktop-tool.png' });
  });

  test('desktop dark stage', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });

    await openApp(page, '/', 'Alex Rivera');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/redesign/desktop-dark-stage.png' });
  });

  test('phone light stage', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });

    await openApp(page, '/', 'Alex Rivera');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/redesign/phone-light-stage.png' });
  });

  test('phone dark stage', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only');
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });

    await openApp(page, '/', 'Alex Rivera');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/redesign/phone-dark-stage.png' });
  });
});
