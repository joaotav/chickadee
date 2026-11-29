import { browser } from 'wxt/browser';
import { create } from './bookmarks';
import { setIcon } from './meta';
import type { Page } from './save';
import { toWebUrl } from './tree';

/** Asks for the `tabs` permission, which reading every tab's URL needs. Call it straight from a click. */
export const requestTabs = () => browser.permissions.request({ permissions: ['tabs'] });

export const hasTabs = () => browser.permissions.contains({ permissions: ['tabs'] });

/** The web pages open in the current window, in tab order, leaving out pinned tabs. */
export async function windowPages(): Promise<Page[]> {
  const tabs = await browser.tabs.query({ currentWindow: true });
  return tabs
    .filter((tab) => !tab.pinned && tab.url && toWebUrl(tab.url))
    .map((tab) => ({ url: tab.url!, title: tab.title || tab.url!, ...(tab.favIconUrl && { favIconUrl: tab.favIconUrl }) }));
}

/** A name for a session saved now, like "Session 22 Nov, 14:30". */
export function sessionName(date = new Date()): string {
  const day = date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `Session ${day}, ${time}`;
}

/** Saves `pages` as a new category at the end of a space. Returns the category's ID. */
export async function saveSession(spaceId: string, name: string, pages: Page[]): Promise<string> {
  const categoryId = await create(spaceId, name);
  for (const { url, title, favIconUrl } of pages) {
    const id = await create(categoryId, title, url);
    // Firefox can't look up favicons later, as in savePage.
    if (import.meta.env.BROWSER === 'firefox' && favIconUrl && /^(https:|data:image\/)/.test(favIconUrl)) await setIcon(id, favIconUrl);
  }
  return categoryId;
}

const PENDING_KEY = 'pendingSession';
const SAVED_KEY = 'savedSession';
// A remembered session older than this is dropped, so allowing the permission later, from the
// browser's add-on settings, doesn't save tabs nobody asked to save then.
const PENDING_MS = 5 * 60_000;
// How long a saved session waits for the popup to show it as "Saved".
const SAVED_MS = 60_000;
// How long the toolbar button shows its check mark.
const BADGE_MS = 4000;

/** A session the background script saved, for the popup to show as "Saved". */
export interface SavedSession {
  name: string;
  /** The space it went in, with its icon. */
  place: string;
  count: number;
  categoryId: string;
}

/**
 * Remembers a session for the background script to save once the `tabs` permission is
 * granted, in storage that the browser clears when it closes.
 */
export const rememberSession = (spaceId: string, name: string, place: string) =>
  browser.storage.session.set({ [PENDING_KEY]: { spaceId, name, place, at: Date.now() } });

/**
 * Saves the session the popup remembered, now that the `tabs` permission is granted, and
 * opens the popup to show it as "Saved". If the popup can't open, the toolbar button shows a
 * check mark for a moment instead.
 */
export async function savePendingSession(): Promise<void> {
  const pending = (await browser.storage.session.get(PENDING_KEY))[PENDING_KEY] as
    | { spaceId: string; name: string; place: string; at: number }
    | undefined;
  await browser.storage.session.remove(PENDING_KEY);
  if (!pending || Date.now() - pending.at > PENDING_MS) return;
  const pages = await windowPages();
  if (pages.length === 0) return;
  const categoryId = await saveSession(pending.spaceId, pending.name, pages);
  const saved: SavedSession = { name: pending.name, place: pending.place, count: pages.length, categoryId };
  await browser.storage.session.set({ [SAVED_KEY]: { ...saved, at: Date.now() } });
  try {
    await browser.action.openPopup();
  } catch {
    await browser.action.setBadgeBackgroundColor({ color: '#2e7d32' });
    await browser.action.setBadgeText({ text: '✓' });
    setTimeout(() => void browser.action.setBadgeText({ text: '' }), BADGE_MS);
  }
}

/** The session the background script just saved, once, so the popup opens on "Saved". */
export async function takeSavedSession(): Promise<SavedSession | undefined> {
  const stored = (await browser.storage.session.get(SAVED_KEY))[SAVED_KEY] as (SavedSession & { at: number }) | undefined;
  if (!stored) return undefined;
  await browser.storage.session.remove(SAVED_KEY);
  if (Date.now() - stored.at > SAVED_MS) return undefined;
  const { at: _, ...saved } = stored;
  return saved;
}
