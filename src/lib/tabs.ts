import { browser } from 'wxt/browser';

/** Opens each URL in a new tab behind the current one, in order. */
export async function openInBackground(urls: string[]): Promise<void> {
  for (const url of urls) await browser.tabs.create({ url, active: false });
}

/**
 * Opens the Chickadee page in a new tab, by its own address, so it opens whatever the
 * browser's new tab page is set to. With a category, the page goes to that category's card.
 */
export async function openChickadee(categoryId?: string): Promise<void> {
  const url = browser.runtime.getURL('/newtab.html');
  await browser.tabs.create({ url: categoryId ? `${url}#${new URLSearchParams({ category: categoryId })}` : url });
}

/** The category the Chickadee page was opened at, from its address's `#…` part. */
export const arrivalCategory = (hash: string) => new URLSearchParams(hash.replace(/^#/, '')).get('category') ?? undefined;
