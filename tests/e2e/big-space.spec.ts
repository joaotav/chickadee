import { addBookmarks, expect, test, type Seed } from './fixtures';

// A space with more links than the first batch drawn, so its cards are drawn over a few frames.
const CATEGORIES = 20;
const LINKS = 25;
const big: Seed[] = [
  { title: 'Small', children: [{ title: 'Inbox', children: [{ title: 'Example', url: 'https://example.com/' }] }] },
  {
    title: 'Big',
    children: Array.from({ length: CATEGORIES }, (_, c) => ({
      title: `Category ${c + 1}`,
      children: Array.from({ length: LINKS }, (_, l) => ({
        title: `Link ${c + 1}.${l + 1}`,
        url: `https://example.com/${c + 1}/${l + 1}`,
      })),
    })),
  },
];

test('a big space shows every card and link, the first ones at once', async ({ dashboard }) => {
  await addBookmarks(dashboard, big);
  await dashboard.getByRole('tab', { name: 'Big' }).click();
  await expect(dashboard.getByRole('link', { name: 'Link 1.1', exact: true })).toBeVisible();
  await expect(dashboard.getByRole('heading', { level: 2 })).toHaveCount(CATEGORIES);
  await expect(dashboard.getByRole('link')).toHaveCount(CATEGORIES * LINKS);
});

test('Go to category reaches a card at the end of a big space', async ({ context, dashboard }) => {
  const ids = await addBookmarks(dashboard, big);
  const page = await context.newPage();
  await page.goto(`${dashboard.url()}#category=${ids[`Category ${CATEGORIES}`]}`);
  await expect(page.getByRole('tab', { name: 'Big' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator(`.slot[aria-label="Category ${CATEGORIES}"]`)).toBeInViewport({ ratio: 0.5 });
});

test('a space shown while small draws every card once it grows', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, [{ title: 'Big', children: [] }]);
  await expect(dashboard.getByRole('tab', { name: 'Big' })).toHaveAttribute('aria-selected', 'true');
  await addBookmarks(dashboard, big[1]!.children!, ids['Big']);
  await expect(dashboard.getByRole('link')).toHaveCount(CATEGORIES * LINKS);
});

test('reading the bookmarks again keeps every card drawn', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, big);
  await dashboard.getByRole('tab', { name: 'Big' }).click();
  await expect(dashboard.getByRole('link')).toHaveCount(CATEGORIES * LINKS);
  await addBookmarks(dashboard, [{ title: 'New', url: 'https://example.org/' }], ids['Category 1']);
  await expect(dashboard.getByRole('link')).toHaveCount(CATEGORIES * LINKS + 1);
});
