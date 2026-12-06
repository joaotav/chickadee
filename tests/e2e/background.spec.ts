import type { Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [{ title: 'Work', children: [{ title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] }] }];

/** A made-up picture of one flat color, as the file the person picks. */
async function pictureFile(page: Page, color: string, width = 3000, height = 2000) {
  const url = await page.evaluate(
    ({ color, width, height }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const context = canvas.getContext('2d')!;
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
      return canvas.toDataURL('image/png');
    },
    { color, width, height },
  );
  return { name: 'picture.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1]!, 'base64') };
}

/** Picks a picture from Settings, which stays open. */
async function choosePicture(page: Page, color = '#ffffff') {
  if (!(await page.getByRole('group', { name: 'Settings' }).isVisible())) await page.getByRole('button', { name: 'Settings' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /^(Choose|Change)…$/ }).click();
  await (await chooser).setFiles(await pictureFile(page, color));
  await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
}

const place = (page: Page) => page.locator('html').getAttribute('data-picture');
/** What draws the picture behind the page, and behind the bar: each "none" without one. */
const drawn = (page: Page) =>
  page.evaluate(() => ({
    page: getComputedStyle(document.body, '::before').backgroundImage,
    bar: getComputedStyle(document.querySelector('header.bar')!).backgroundImage,
  }));
const background = (page: Page, selector: string) => page.locator(selector).evaluate((element) => getComputedStyle(element).backgroundColor);
const token = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.backgroundColor = `var(--${name})`;
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, name);

test('a chosen picture shows behind the whole page, shrunk, and new tabs open with it', async ({ context, dashboard, newTab }) => {
  await addBookmarks(dashboard, sample);
  expect(await place(dashboard)).toBeNull();
  expect(await drawn(dashboard)).toEqual({ page: 'none', bar: 'none' });

  await choosePicture(dashboard);
  expect(await place(dashboard)).toBe('page');
  const shown = await drawn(dashboard);
  expect(shown.page).toContain('url("data:image/jpeg');
  expect(shown.bar).toContain('url("data:image/jpeg');

  // 3000 by 2000 pixels, made to fit in 1920, and kept on this computer only.
  const size = await dashboard.evaluate(async () => {
    const { backgroundPicture } = await chrome.storage.local.get('backgroundPicture');
    const image = new Image();
    image.src = backgroundPicture as string;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight, Object.keys(await chrome.storage.sync.get(null)).join()];
  });
  expect(size).toEqual([1920, 1280, '']);

  // Records the picture's place when the page has run its scripts, before storage can answer.
  await context.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      (window as unknown as { placeAtLoad?: string }).placeAtLoad = document.documentElement.dataset.picture;
    });
  });
  const later = await newTab();
  await expect(later.locator('html')).toHaveAttribute('data-picture', 'page');
  expect(await later.evaluate(() => (window as unknown as { placeAtLoad?: string }).placeAtLoad)).toBe('page');
});

test('the picture can show behind the top bar only or below it, more or less faded', async ({ dashboard }) => {
  await addBookmarks(dashboard, sample);
  await choosePicture(dashboard);

  await dashboard.getByRole('radio', { name: 'Top bar only' }).check();
  expect(await place(dashboard)).toBe('bar');
  let shown = await drawn(dashboard);
  expect(shown.bar).toContain('url("data:image/jpeg');
  expect(shown.page).toBe('none');

  await dashboard.getByRole('radio', { name: 'Below the top bar' }).check();
  expect(await place(dashboard)).toBe('body');
  shown = await drawn(dashboard);
  expect(shown.page).toContain('url("data:image/jpeg');
  expect(shown.bar).toBe('none');

  const fade = () => dashboard.evaluate(() => document.documentElement.style.getPropertyValue('--fade'));
  expect(await fade()).toBe('50%');
  await dashboard.getByRole('slider', { name: 'Fade' }).fill('80');
  expect(await fade()).toBe('80%');

  // Another picture keeps the place and the fade.
  await choosePicture(dashboard, '#000000');
  expect(await place(dashboard)).toBe('body');
  expect(await fade()).toBe('80%');
});

test('what sits straight on the page or the bar keeps a plain color behind it', async ({ dashboard }) => {
  // The empty page's message, on first run.
  await choosePicture(dashboard);
  expect(await background(dashboard, '.notice')).toBe(await token(dashboard, 'bg'));

  await addBookmarks(dashboard, sample);
  await expect(dashboard.getByRole('button', { name: '+ New category' })).toBeVisible();
  expect(await background(dashboard, '.new-category')).toBe(await token(dashboard, 'bg'));
  for (const selector of ['.space-actions', '.bar > .end > .actions', '.settings']) {
    expect(await background(dashboard, selector), selector).toBe(await token(dashboard, 'bar'));
  }

  // Without a picture there, they're as they were: nothing of their own behind them.
  await dashboard.getByRole('radio', { name: 'Top bar only' }).check();
  expect(await background(dashboard, '.new-category')).toBe('rgba(0, 0, 0, 0)');
  await dashboard.getByRole('radio', { name: 'Below the top bar' }).check();
  expect(await background(dashboard, '.bar > .end > .actions')).toBe('rgba(0, 0, 0, 0)');
});

test('Remove brings back the plain page, also in other open tabs', async ({ dashboard, newTab }) => {
  await addBookmarks(dashboard, sample);
  await choosePicture(dashboard);
  const other = await newTab();
  await expect(other.locator('html')).toHaveAttribute('data-picture', 'page');

  await dashboard.getByRole('button', { name: 'Remove' }).click();
  expect(await place(dashboard)).toBeNull();
  expect(await drawn(dashboard)).toEqual({ page: 'none', bar: 'none' });
  await expect(dashboard.getByRole('button', { name: 'Choose…' })).toBeVisible();
  await expect(other.locator('html')).not.toHaveAttribute('data-picture');
  expect(await dashboard.evaluate(async () => Object.keys(await chrome.storage.local.get(['background', 'backgroundPicture'])))).toEqual([]);
});
