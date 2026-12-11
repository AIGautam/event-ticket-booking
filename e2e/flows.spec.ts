import { expect, test, type Page } from '@playwright/test';

async function logIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
}

const card = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
const searchForm = (page: Page) => page.getByRole('form', { name: 'Search events' });

test('register, log in, search, book and cancel', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Name').fill('Asha');
  await page.getByLabel('Email').fill('asha@example.com');
  await page.getByLabel('Password').fill('asha-password-1');
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Log out' }).click();
  await logIn(page, 'asha@example.com', 'asha-password-1');

  const search = searchForm(page);
  await search.getByLabel('Category').fill('music');
  await search.getByLabel('Max price (₹)').fill('700');
  await search.getByRole('button', { name: 'Search' }).click();
  await expect(card(page, 'Acoustic Rooftop Session')).toBeVisible();
  await expect(card(page, 'Monsoon Jazz Evening')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Book Acoustic Rooftop Session' })).toBeDisabled();

  await search.getByRole('button', { name: 'Clear' }).click();
  await search.getByLabel('Name').fill('jazz');
  await search.getByLabel('Venue').fill('mumbai');
  await search.getByRole('button', { name: 'Search' }).click();
  const jazz = card(page, 'Monsoon Jazz Evening');
  await expect(jazz).toContainText('120 seats left');
  await jazz.getByLabel('Tickets').fill('2');
  await jazz.getByRole('button', { name: 'Book Monsoon Jazz Evening' }).click();
  await expect(page.getByRole('status')).toContainText('Booked 2 ticket(s)');
  await expect(jazz).toContainText('118 seats left');

  await page.getByRole('link', { name: 'My Bookings' }).click();
  const booking = card(page, 'Monsoon Jazz Evening');
  await expect(booking).toContainText('₹1,598.00');
  await expect(booking).toContainText('Confirmed');
  page.once('dialog', (dialog) => dialog.accept());
  await booking.getByRole('button', { name: /Cancel booking/ }).click();
  await expect(booking).toContainText('Cancelled');
  await expect(booking.getByRole('button')).toHaveCount(0);

  await page.getByRole('link', { name: 'Events' }).click();
  await expect(card(page, 'Monsoon Jazz Evening')).toContainText('120 seats left');
});

test('admin creates, edits, adds seats to and deletes an event', async ({ page }) => {
  await logIn(page, 'admin@example.com', 'admin-password-123');
  await page.getByRole('link', { name: 'Admin' }).click();

  await page.getByLabel('Event code').fill('e2e-1');
  await page.getByLabel('Event name').fill('Browser Test Gala');
  await page.getByLabel('Venue').fill('Test Arena');
  await page.getByLabel('Category').fill('Gala');
  await page.getByLabel('Starts at').fill('2035-05-05T18:00');
  await page.getByLabel('Ticket price (₹)').fill('250.50');
  await page.getByLabel('Available seats').fill('5');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('status')).toContainText('Created');
  const row = page.getByRole('listitem', { name: /Browser Test/ });
  await expect(row).toContainText('₹250.50 · 5 seats');

  await page.getByLabel('Event code').fill('DEMO-JAZZ');
  await page.getByLabel('Event name').fill('Duplicate');
  await page.getByLabel('Venue').fill('x');
  await page.getByLabel('Category').fill('x');
  await page.getByLabel('Starts at').fill('2035-05-05T18:00');
  await page.getByLabel('Ticket price (₹)').fill('1');
  await page.getByLabel('Available seats').fill('1');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('alert')).toContainText('code already exists');

  await page.getByRole('button', { name: 'Edit Browser Test Gala' }).click();
  await page.getByLabel('Event name').fill('Browser Test Gala Night');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toContainText('Updated');

  await row.getByLabel('Add seats', { exact: true }).fill('20');
  await row.getByRole('button', { name: /Add seats to/ }).click();
  await expect(row).toContainText('25 seats available');

  page.once('dialog', (dialog) => dialog.accept());
  await row.getByRole('button', { name: /Delete/ }).click();
  await expect(page.getByRole('status')).toContainText('Deleted');
  await expect(row).toHaveCount(0);
});

test('shows a clear error for a wrong password and fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@example.com');
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');

  await logIn(page, 'admin@example.com', 'admin-password-123');
  for (const link of ['Events', 'My Bookings', 'Admin']) {
    await page.getByRole('link', { name: link }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Loading' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});
