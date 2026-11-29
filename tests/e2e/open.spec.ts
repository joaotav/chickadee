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
