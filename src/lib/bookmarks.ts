import { browser } from 'wxt/browser';
import type { BookmarkNode } from './node';
import { pickOtherBookmarksFolder } from './root';

/** The folder in Other Bookmarks that holds every space. */
export const ROOT_TITLE = 'Chickadee';
/** What the folder was called before 0.6.0, which bookmarks files exported then still use. */
export const OLD_ROOT_TITLE = 'Workspace';
const ROOT_ID_KEY = 'workspaceRootId';

/**
 * Returns the ID of the Chickadee folder, creating it on first use. Before creating one, looks
 * for a Chickadee folder directly in Other Bookmarks, so one that arrived through sync is
 * adopted instead of duplicated. Folders elsewhere are never adopted, even with that name.
 */
export async function ensureRoot(): Promise<string> {
  const stored = (await browser.storage.local.get(ROOT_ID_KEY))[ROOT_ID_KEY];
  if (typeof stored === 'string') {
    const [node] = await browser.bookmarks.get(stored).catch(() => []);
    if (node && node.url === undefined) return node.id;
  }

  const parentId = pickOtherBookmarksFolder((await browser.bookmarks.getTree())[0]!);
  const existing = (await browser.bookmarks.getChildren(parentId)).find(
    (node) => node.title === ROOT_TITLE && node.url === undefined && (node as BookmarkNode).type !== 'separator',
  );
  const id = existing?.id ?? (await browser.bookmarks.create({ parentId, title: ROOT_TITLE })).id;
  await browser.storage.local.set({ [ROOT_ID_KEY]: id });
  return id;
}

/** The fallback for a parent folder the browser gives no name. */
const OTHER_BOOKMARKS = 'Other Bookmarks';

/**
 * The names of the Chickadee folder and of the folder it's in, as the browser shows them:
 * "Other Bookmarks" and "Chickadee" in English Firefox, "Other favorites" in Edge, and
 * translated in other languages. A folder renamed or moved by hand gives its names now.
 */
export async function rootNames(): Promise<{ parent: string; root: string }> {
  const [root] = await browser.bookmarks.get(await ensureRoot());
  const [parent] = root!.parentId ? await browser.bookmarks.get(root!.parentId).catch(() => []) : [];
  return { parent: parent?.title || OTHER_BOOKMARKS, root: root!.title || ROOT_TITLE };
}

/** The Chickadee folder with its whole subtree. */
export async function getWorkspace(): Promise<BookmarkNode> {
  const [root] = await browser.bookmarks.getSubTree(await ensureRoot());
  return root!;
}

/** Creates a folder at the end of `parentId`, or a link when `url` is given. Returns its ID. */
export async function create(parentId: string, title: string, url?: string): Promise<string> {
  return (await browser.bookmarks.create({ parentId, title, ...(url !== undefined && { url }) })).id;
}

/** Renames a folder or link, or changes a link's URL. */
export async function update(id: string, changes: { title?: string; url?: string }): Promise<void> {
  await browser.bookmarks.update(id, changes);
}

/** Where a folder or link is, as `move` takes it: its folder, and the item after it if any. */
export async function position(id: string): Promise<{ parentId: string; before?: string }> {
  const [node] = await browser.bookmarks.get(id);
  const siblings = await browser.bookmarks.getChildren(node!.parentId!);
  const before = siblings[siblings.findIndex((sibling) => sibling.id === id) + 1]?.id;
  return before === undefined ? { parentId: node!.parentId! } : { parentId: node!.parentId!, before };
}

/**
 * Moves a folder or link to just before `before`, in whatever folder that is, or to the end
 * of `parentId` when there is no `before`.
 */
export async function move(id: string, { parentId, before }: { parentId: string; before?: string }): Promise<void> {
  if (before === undefined) {
    await browser.bookmarks.move(id, { parentId });
    return;
  }
  const [[node], [target]] = await Promise.all([browser.bookmarks.get(id), browser.bookmarks.get(before)]);
  let index = target!.index!;
  // Chrome counts the index with the moved item still in its old place, Firefox without it.
  // They only disagree when moving down within the same folder.
  if (import.meta.env.BROWSER === 'firefox' && node!.parentId === target!.parentId && node!.index! < index) index--;
  await browser.bookmarks.move(id, { parentId: target!.parentId, index });
}

/**
 * Calls `onChange` after any bookmark change, wherever it came from: this page, the browser's
 * bookmark manager or sync. Bursts of events, like a sync, are debounced into one call.
 * Returns a function that stops listening.
 */
export function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const changed = () => {
    clearTimeout(timer);
    timer = setTimeout(onChange, 50);
  };
  const events = [
    browser.bookmarks.onCreated,
    browser.bookmarks.onRemoved,
    browser.bookmarks.onChanged,
    browser.bookmarks.onMoved,
    // Chrome only.
    browser.bookmarks.onChildrenReordered,
  ].filter((event) => event !== undefined);
  for (const event of events) event.addListener(changed);
  return () => {
    clearTimeout(timer);
    for (const event of events) event.removeListener(changed);
  };
}
