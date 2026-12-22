import { readFile } from 'node:fs/promises';
import { addEntry, expect, expectAccessible, PASSWORD, signUp, test } from './fixtures';

test('the sample sheet recalculates when a line is left out', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('$2,113.33')).toBeVisible();
  await page.getByRole('button', { name: /Winter boots/ }).click();
  await expect(page.getByText('$2,242.33')).toBeVisible();
});

test('signing in and out', async ({ page }) => {
  await page.goto('/budgets');
  await expect(page).toHaveURL('/login?next=%2Fbudgets');

  const email = await signUp(page);
  await page.reload();
  await expect(page.getByText('Nothing yet')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/login');

  await page.goto('/budgets');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('not the password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That email and password do not match.')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/budgets');
});

test('a session that ended elsewhere leads back to sign-in, without a loop', async ({
  page,
  context,
}) => {
  await signUp(page);
  await context.clearCookies();
  await context.addCookies([
    { name: '__Host-session', value: 'stale', domain: 'localhost', path: '/', secure: true },
  ]);
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/login?next=%2Fdashboard');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('entries can be added, edited and deleted, and the totals follow', async ({ page }) => {
  await signUp(page);
  await addEntry(page, { amount: '1,000', description: 'Pay', category: 'Salary', income: true });
  await addEntry(page, { amount: '0.10', description: 'Mint', category: 'Food' });
  await addEntry(page, { amount: '0.20', description: 'Gum', category: 'Food' });
  await expect(page.getByText('$999.70 left')).toBeVisible();

  await page.getByRole('button', { name: 'Edit Gum' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Amount in dollars').fill('nonsense');
  await dialog.getByRole('button', { name: 'Save entry' }).click();
  await expect(dialog.getByText('Enter an amount above zero, like 12.50.')).toBeVisible();
  await dialog.getByLabel('Amount in dollars').fill('1500.20');
  await dialog.getByRole('button', { name: 'Save entry' }).click();
  await expect(page.getByText('$500.30 overspent')).toBeVisible();

  await page.getByRole('button', { name: 'Delete Gum' }).click();
  await page.getByRole('button', { name: 'Keep entry' }).click();
  await page.getByRole('button', { name: 'Delete Gum' }).click();
  await page.getByRole('button', { name: 'Delete entry' }).click();
  await expect(page.getByText('$999.90 left')).toBeVisible();
});

test('entries can be filtered, searched and downloaded', async ({ page }) => {
  await signUp(page);
  await addEntry(page, { amount: '12', description: 'Lunch', category: 'Food' });
  await addEntry(page, { amount: '30', description: 'Taxi', category: 'Transport' });

  await page.getByRole('link', { name: /Transport/ }).click();
  await expect(page).toHaveURL(/category=Transport/);
  await expect(page.getByText('1 entry')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Lunch' })).toBeHidden();

  await page.getByLabel('Category').selectOption('');
  await page.getByLabel('Description contains').fill('lun');
  await expect(page).toHaveURL(/q=lun/);
  await expect(page.getByRole('button', { name: 'Edit Lunch' })).toBeVisible();
  await expect(page.getByLabel('Description contains')).toBeFocused();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv).toContain('"Lunch","Food",expense,12.00');
  expect(csv).not.toContain('Taxi');

  await page.getByLabel('Description contains').fill('zzz');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByText('2 entries')).toBeVisible();
  await expect(page.getByLabel('Description contains')).toHaveValue('');
});

test('a budget warns when spending passes it', async ({ page }) => {
  await signUp(page);
  await addEntry(page, { amount: '60', description: 'Shop', category: 'Food' });
  await page.getByRole('link', { name: 'Budgets' }).click();
  await page.getByRole('button', { name: 'Set limit for Food' }).click();
  await page.getByLabel('Dollars per month').fill('50');
  await page.getByRole('button', { name: 'Save limit' }).click();
  await expect(page.getByText('$10.00 over the limit')).toBeVisible();
  await page.getByRole('button', { name: 'Change limit for Food' }).click();
  await page.getByRole('button', { name: 'Remove limit' }).click();
  await expect(page.getByText('$10.00 over the limit')).toBeHidden();
});

test('the password can be changed and the account deleted', async ({ page }) => {
  const email = await signUp(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByLabel('New password').fill('another good password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Password changed')).toBeVisible();

  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Enter your password to confirm').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(dialog.getByText('That password is not correct.')).toBeVisible();
  await dialog.getByLabel('Enter your password to confirm').fill('another good password');
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page meets WCAG AA and fits its screen, ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const check = async () => {
      await expectAccessible(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    };
    for (const path of ['/', '/login', '/register', '/missing']) {
      await page.goto(path);
      await check();
    }
    await signUp(page);
    await addEntry(page, { amount: '900', description: 'Pay', category: 'Salary', income: true });
    await addEntry(page, { amount: '1234.56', description: 'Rent', category: 'Housing' });
    await check();
    await page.getByRole('button', { name: 'Edit Rent' }).click();
    await check();
    for (const path of ['/transactions', '/budgets', '/settings']) {
      await page.goto(path);
      await expect(page.getByText('Loading')).toHaveCount(0);
      await check();
    }
  });
}

test('the content security policy is strict and the theme choice survives a reload', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const response = await page.goto('/');
  const csp = response!.headers()['content-security-policy'];
  expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Use light theme' })).toBeVisible();
});
