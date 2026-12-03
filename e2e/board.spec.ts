import { devices, expect, type Page, test } from '@playwright/test';

// One household's first day: each flow picks up where the last one left the board.
test.describe.configure({ mode: 'serial' });

let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});

test.afterAll(async () => {
  await page.close();
});

const names = () => page.locator('li[data-sortable-id] h2').allTextContents();

/** An empty board adds an app at once; after that, the + tile first asks which kind of tile. */
async function addApp(name: string, home: string, internet: string, { empty = false } = {}) {
  const sheet = page.getByRole('dialog');
  if (empty) await page.getByRole('button', { name: 'Add app' }).click();
  else {
    await page.getByRole('button', { name: 'Add a tile' }).click({ force: true });
    await sheet.getByRole('button', { name: /^App/ }).click();
  }
  await sheet.getByRole('textbox', { name: 'Name' }).fill(name);
  await sheet.getByRole('textbox', { name: 'Home link' }).fill(home);
  await sheet.getByRole('textbox', { name: 'Internet link' }).fill(internet);
  await sheet.getByRole('button', { name: 'Add app' }).click();
  await expect(sheet).toBeHidden();
}

test('set up, add an app with both links, and find its tile after a reload', async () => {
  await page.goto('/');
  await page.getByLabel('Your name').fill('Alex');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel('Password').fill('admin-password');
  await page.getByRole('button', { name: 'Create admin' }).click();
  await addApp('Jellyfin', 'nas.local:8096', 'https://jellyfin.example.com', { empty: true });
  await page.reload();
  await expect(page.getByRole('link', { name: 'Open Jellyfin, home link' })).toHaveAttribute(
    'href',
    'http://nas.local:8096',
  );
  await expect(page.getByRole('link', { name: 'Open Jellyfin, internet link' })).toHaveAttribute(
    'href',
    'https://jellyfin.example.com',
  );
});

test('drag a tile to a new place, and it stays there after a reload', async () => {
  await page.getByRole('button', { name: 'Edit' }).click();
  await addApp('Sonarr', 'http://nas.local:8989', 'https://sonarr.example.com');
  expect(await names()).toEqual(['Jellyfin', 'Sonarr']);
  const from = await page.locator('li[data-sortable-id]').first().boundingBox();
  const to = await page.locator('li[data-sortable-id]').last().boundingBox();
  if (!from || !to) throw new Error('The tiles are not on the page.');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await expect.poll(names).toEqual(['Sonarr', 'Jellyfin']);
  await page.mouse.up();
  await page.reload();
  await expect.poll(names).toEqual(['Sonarr', 'Jellyfin']);
});

test('remove a tile, undo, and it is still there after a reload', async () => {
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove Jellyfin' }).click({ force: true });
  await expect.poll(names).toEqual(['Sonarr']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(names).toEqual(['Sonarr', 'Jellyfin']);
  await page.reload();
  await expect.poll(names).toEqual(['Sonarr', 'Jellyfin']);
});

test('on a phone, the add sheet rests on the bottom edge, keyboard or not', async ({ browser }) => {
  const phone = await browser.newPage({ ...devices['iPhone 14'], colorScheme: 'dark' });
  await phone.goto('/');
  await phone.getByLabel('Email').fill('alex@example.com');
  await phone.getByLabel('Password').fill('admin-password');
  await phone.getByRole('button', { name: 'Sign in' }).tap();
  await phone.getByRole('button', { name: 'Edit' }).tap();
  await phone.getByRole('button', { name: 'Add a tile' }).tap({ force: true });
  const sheet = phone.getByRole('dialog');
  await sheet.getByRole('button', { name: /^App/ }).tap();
  const bottom = async () => {
    const box = await sheet.boundingBox();
    return box && Math.round(box.y + box.height);
  };
  const { width, height } = phone.viewportSize()!;
  await expect.poll(bottom).toBe(height);
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toBeInViewport();
  // A keyboard that shrinks the page.
  await sheet.getByRole('textbox', { name: 'Name' }).focus();
  await phone.setViewportSize({ width, height: height - 300 });
  await expect.poll(bottom).toBe(height - 300);
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toBeInViewport();
  await phone.close();
});
