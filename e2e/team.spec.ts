import { test, expect } from '@playwright/test';
import { clearStorage, goto, seedEmployees, sheetOpen } from './helpers/storage';

test.describe('Team management', () => {
  test.beforeEach(async ({ page }) => {
    await goto(page, '/team');
    await clearStorage(page);
    await page.reload();
    await page.waitForLoadState('networkidle');
  });

  // ── Add employee ──────────────────────────────────────────────────────────

  test('add new employee via FAB', async ({ page }) => {
    await page.locator('button.fab').tap();

    const sheet = page.locator('app-action-sheet');
    await expect(sheetOpen(sheet)).toBeVisible();

    await sheet.locator('app-text-input input').fill('Maria Schmidt');
    await sheet.locator('app-number-input input').fill('32');

    await sheet.locator('button.btn-primary-large').tap();

    await expect(sheetOpen(sheet)).not.toBeVisible();

    const card = page.locator('.employee-card', { hasText: 'Maria Schmidt' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('32');
  });

  test('add employee button is disabled when name is empty', async ({ page }) => {
    await page.locator('button.fab').tap();
    const sheet = page.locator('app-action-sheet');

    await sheet.locator('app-number-input input').fill('40');

    const submitBtn = sheet.locator('button.btn-primary-large');
    await expect(submitBtn).toBeDisabled();
  });

  test('shows an error and blocks submit for a duplicate name', async ({ page }) => {
    await seedEmployees(page, [{ id: 'emp-dup', name: 'Karl Braun', weeklyHours: 40 }]);
    await page.reload();
    await page.waitForLoadState('networkidle');

    await page.locator('button.fab').tap();
    const sheet = page.locator('app-action-sheet');
    await sheet.locator('app-text-input input').fill(' karl braun ');
    await sheet.locator('app-number-input input').fill('40');

    await expect(sheet.locator('.form-error')).toHaveText(
      'Ein Mitarbeiter mit diesem Namen existiert bereits.',
    );
    await expect(sheet.locator('button.btn-primary-large')).toBeDisabled();
  });

  test('shows an error and blocks submit for 0 weekly hours', async ({ page }) => {
    await page.locator('button.fab').tap();
    const sheet = page.locator('app-action-sheet');
    await sheet.locator('app-text-input input').fill('Null Stunden');
    await sheet.locator('app-number-input input').fill('0');

    await expect(sheet.locator('.form-error')).toHaveText(
      'Wochenstunden müssen größer als 0 sein.',
    );
    await expect(sheet.locator('button.btn-primary-large')).toBeDisabled();
  });

  // ── Edit employee ─────────────────────────────────────────────────────────

  test('edit existing employee name and hours', async ({ page }) => {
    await seedEmployees(page, [
      { id: 'emp-edit', name: 'Karl Braun', weeklyHours: 40 },
    ]);
    await page.reload();
    await page.waitForLoadState('networkidle');

    await page.locator('.employee-card', { hasText: 'Karl Braun' }).tap();

    const sheet = page.locator('app-action-sheet');
    await expect(sheetOpen(sheet)).toBeVisible();

    await expect(sheet.locator('app-text-input input')).toHaveValue('Karl Braun');
    await expect(sheet.locator('app-number-input input')).toHaveValue('40');

    await sheet.locator('app-text-input input').fill('Karl Braun Jr.');
    await sheet.locator('app-number-input input').fill('35');

    await sheet.locator('button.btn-primary-large').tap();

    const card = page.locator('.employee-card', { hasText: 'Karl Braun Jr.' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('35');
  });

  test('changing the entry date is recorded in the entry date log', async ({ page }) => {
    await seedEmployees(page, [{ id: 'emp-date', name: 'Datum Tester', weeklyHours: 40 }]);
    await page.reload();
    await page.waitForLoadState('networkidle');

    const card = page.locator('.employee-card', { hasText: 'Datum Tester' });
    const sheet = page.locator('app-action-sheet');

    await card.tap();
    await expect(sheet.locator('.entry-date-log')).not.toBeVisible();

    // Pick the 1st of the displayed month (the employee has no entry date yet).
    await sheet.locator('.day-cell:not(.not-current-month)').first().tap();
    await sheet.locator('button.btn-primary-large').tap();
    await expect(sheetOpen(sheet)).not.toBeVisible();

    await card.tap();
    const log = sheet.locator('.entry-date-log li');
    await expect(log).toHaveCount(1);
    await expect(log).toContainText('kein Datum');
    await expect(log).toContainText(/→ 01\.\d{2}\.\d{4}/);
  });

  // ── Employee status (inactive) ────────────────────────────────────────────

  test('inactive employee card has inactive styling', async ({ page }) => {
    await seedEmployees(page, [
      { id: 'emp-active', name: 'Aktive Person', weeklyHours: 40, active: true },
      { id: 'emp-inactive', name: 'Inaktive Person', weeklyHours: 20, active: false },
    ]);
    await page.reload();
    await page.waitForLoadState('networkidle');

    const inactiveCard = page.locator('.employee-card.inactive');
    await expect(inactiveCard).toBeVisible();
    await expect(inactiveCard).toContainText('Inaktive Person');

    // Use regex for case-sensitive match — "Inaktive" contains "aktive" so a
    // plain string would match both cards (Playwright's hasText is case-insensitive)
    const activeCard = page.locator('.employee-card', { hasText: /Aktive Person/ });
    await expect(activeCard).not.toHaveClass(/inactive/);
  });

  // ── Delete employee ───────────────────────────────────────────────────────

  test('delete employee removes card', async ({ page }) => {
    await seedEmployees(page, [
      { id: 'emp-del', name: 'Lösch Mich', weeklyHours: 20 },
    ]);
    await page.reload();
    await page.waitForLoadState('networkidle');

    await page.locator('.employee-card', { hasText: 'Lösch Mich' }).tap();
    const sheet = page.locator('app-action-sheet');
    await expect(sheetOpen(sheet)).toBeVisible();

    await sheet.locator('button.btn-danger-ghost').tap();

    await expect(page.locator('.employee-card', { hasText: 'Lösch Mich' })).not.toBeVisible();
    await expect(sheetOpen(sheet)).not.toBeVisible();
  });

  // ── Pause / Exit flows ────────────────────────────────────────────────────

  test('pause flow shows calendar picker', async ({ page }) => {
    await seedEmployees(page, [
      { id: 'emp-pause', name: 'Pause Tester', weeklyHours: 40 },
    ]);
    await page.reload();
    await page.waitForLoadState('networkidle');

    await page.locator('.employee-card', { hasText: 'Pause Tester' }).tap();
    const sheet = page.locator('app-action-sheet');

    await sheet.locator('button.btn-secondary-large', { hasText: 'pausieren' }).tap();

    await expect(sheet.locator('.pause-flow app-calendar')).toBeVisible();

    await sheet.locator('button.btn-secondary-large', { hasText: 'Abbrechen' }).tap();
    // Back in the edit form: the pause flow is gone (the entry date calendar is visible again).
    await expect(sheet.locator('.pause-flow')).not.toBeVisible();
  });

  test('exit flow shows calendar picker', async ({ page }) => {
    await seedEmployees(page, [
      { id: 'emp-exit', name: 'Exit Tester', weeklyHours: 40 },
    ]);
    await page.reload();
    await page.waitForLoadState('networkidle');

    await page.locator('.employee-card', { hasText: 'Exit Tester' }).tap();
    const sheet = page.locator('app-action-sheet');

    await sheet.locator('button.btn-secondary-large', { hasText: 'Austritt' }).tap();
    await expect(sheet.locator('app-calendar')).toBeVisible();
  });

  // ── Snapshots ─────────────────────────────────────────────────────────────

  test('snapshot: team with employees', async ({ page }) => {
    await seedEmployees(page, [
      { id: 'snap-1', name: 'Anna Vollzeit', weeklyHours: 40 },
      { id: 'snap-2', name: 'Bea Teilzeit', weeklyHours: 20 },
      { id: 'snap-3', name: 'Carl Mini', weeklyHours: 10, active: false },
    ]);
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('team-with-employees.png');
  });

  test('snapshot: add employee sheet open', async ({ page }) => {
    await page.locator('button.fab').tap();
    const sheet = page.locator('app-action-sheet');
    // Wait for the form to appear (inner content, not the zero-dimension host)
    await expect(sheet.locator('.add-employee-form')).toBeVisible();
    // The calendar shows the current month, so mask it to keep the snapshot date-independent.
    await expect(page).toHaveScreenshot('team-add-sheet.png', { mask: [sheet.locator('app-calendar')] });
  });
});
