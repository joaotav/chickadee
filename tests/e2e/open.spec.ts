import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [{ title: '💼 Work', children: [{ title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] }] }];

const gitlab = { url: 'https://gitlab.com/explore', title: 'Explore · GitLab' };

test('the popup opens Chickadee in a new tab and closes', async ({ context, dashboard, popup }) => {
  await addBookmarks(dashboard, sample);
  const page = await popup(gitlab);
  const opened = context.waitForEvent('page');
  const closed = page.waitForEvent('close');
  // A real click can fail when the page closes before Playwright's checks after it finish.
  await page.getByRole('button', { name: 'Open the Chickadee app' }).dispatchEvent('click');
  const chickadee = await opened;
  await closed;
  expect(new URL(chickadee.url()).pathname).toBe('/newtab.html');
  await expect(chickadee.getByRole('list', { name: 'Links in Repos' })).toBeVisible();
});

test('the popup can open Chickadee before there is anything to save into', async ({ dashboard: _, popup }) => {
  // The new tab page creates an empty Workspace folder.
  const page = await popup(gitlab);
  await expect(page.getByText('Create a category on the new tab page first')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open the Chickadee app' })).toBeVisible();
});

test('Chickadee opened at a category shows its space, opens its card and outlines it for a moment', async ({ context, dashboard }) => {
  const ids = await addBookmarks(dashboard, [
    ...sample,
    { title: 'Home', children: [{ title: 'Media', children: [{ title: 'Radio', url: 'https://example.com/' }] }] },
  ]);
  await dashboard.getByRole('tab', { name: 'Home' }).click();
  await dashboard.getByRole('button', { name: 'Collapse all' }).click();
  await dashboard.getByRole('tab', { name: '💼 Work' }).click();

  const page = await context.newPage();
  await page.goto(`${dashboard.url()}#category=${ids['Media']}`);
  await expect(page.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('link', { name: 'Radio' })).toBeVisible();
  const slot = page.locator('.slot[aria-label="Media"]');
  await expect(slot).toHaveClass(/arrived/);
  await expect(slot).not.toHaveClass(/arrived/, { timeout: 6000 });
  // The address is cleared, so reloading doesn't go there again.
  expect(new URL(page.url()).hash).toBe('');
});

test('after saving, Go to category opens Chickadee at the category the page went into', async ({ context, dashboard, popup }) => {
  await addBookmarks(dashboard, [...sample, { title: 'Home', children: [{ title: 'Media', children: [] }] }]);
  const page = await popup(gitlab);
  await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Media' });
  await page.getByRole('button', { name: 'Save' }).click();
  const button = page.getByRole('button', { name: 'Go to category' });
  await expect(button).toHaveAccessibleDescription('in Home › Media');

  const opened = context.waitForEvent('page');
  const closed = page.waitForEvent('close');
  await button.dispatchEvent('click');
  const chickadee = await opened;
  await closed;
  await expect(chickadee.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true');
  await expect(chickadee.locator('.slot[aria-label="Media"]')).toHaveClass(/arrived/);
  await expect(chickadee.getByRole('link', { name: 'Explore · GitLab' })).toBeVisible();
});
