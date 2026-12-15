import { isFolder, isLink, type BookmarkNode } from './node';

export interface Link {
  id: string;
  title: string;
  url: string;
  /** Only http and https links are clickable. Others, like javascript: bookmarklets, are shown as text. */
  openable: boolean;
  /** The favicon saved with the link from the popup, in Firefox. */
  icon?: string;
}

export interface Category {
  id: string;
  title: string;
  links: Link[];
}

export interface Space {
  id: string;
  name: string;
  emoji: string | null;
  /** Links directly inside the space folder, outside any category. Shown as an "Unsorted" card. */
  unsorted: Link[];
  categories: Category[];
}

export const UNSORTED = 'Unsorted';

const OPENABLE_PROTOCOLS = new Set(['http:', 'https:']);

function isOpenable(url: string): boolean {
  try {
    return OPENABLE_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

/**
 * Turns what the user typed into a web address, so "github.com" becomes "https://github.com/".
 * Returns null for anything that isn't an http or https address, or that carries a username
 * or password.
 */
export function toWebUrl(input: string): string | null {
  const text = input.trim();
  // A scheme like "mailto:", but not a port like "localhost:3000".
  const hasScheme = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(text);
  try {
    const url = new URL(hasScheme ? text : `https://${text}`);
    // Chrome escapes spaces in a host name, turning "not a url" into "not%20a%20url", where
    // the standard and Firefox refuse it.
    const validHost = url.hostname && !url.hostname.includes('%');
    return OPENABLE_PROTOCOLS.has(url.protocol) && validHost && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** The title for a link saved without one: its hostname without "www.". */
export const defaultTitle = (url: string) => new URL(url).hostname.replace(/^www\./, '');

type Icons = Map<string, string>;

function toLink(node: { id: string; title: string; url: string }, icons: Icons): Link {
  const link: Link = { id: node.id, title: node.title || node.url, url: node.url, openable: isOpenable(node.url) };
  const icon = icons.get(node.id);
  return icon ? { ...link, icon } : link;
}

function directLinks(folder: BookmarkNode, icons: Icons): Link[] {
  return (folder.children ?? []).filter(isLink).map((node) => toLink(node, icons));
}

/** Links anywhere inside a folder, in order. Subfolders of a category are shown flattened. */
function allLinks(folder: BookmarkNode, icons: Icons): Link[] {
  return (folder.children ?? []).flatMap((child) =>
    isFolder(child) ? allLinks(child, icons) : isLink(child) ? [toLink(child, icons)] : [],
  );
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/**
 * Splits a leading emoji off a space's folder name: "💼 Work" becomes 💼 and "Work".
 * Works on whole graphemes, so emoji made of several code points, like 🛠️ or 🇧🇷, stay intact.
 */
export function splitEmoji(title: string): { emoji: string | null; name: string } {
  const first = graphemes.segment(title)[Symbol.iterator]().next().value?.segment;
  if (first && EMOJI.test(first)) return { emoji: first, name: title.slice(first.length).trimStart() };
  return { emoji: null, name: title };
}

/** The folder name for a space: its emoji, if it has one, then its name. */
export const joinEmoji = (emoji: string | null, name: string) => (emoji ? `${emoji} ${name}` : name);

/**
 * A name cut to `max` characters, ending in "…", for the browser's own dropdown lists, which
 * grow as wide as their longest option. Cuts between whole graphemes, so emoji stay intact.
 */
export function shorten(name: string, max = 40): string {
  const parts = [...graphemes.segment(name)].map((part) => part.segment);
  return parts.length <= max
    ? name
    : `${parts
        .slice(0, max - 1)
        .join('')
        .trimEnd()}…`;
}

/** Text lowercased and without accents, for matching what's typed: "midia" finds "Mídia". */
export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether two space or category names count as the same name: letter case doesn't matter. */
export const sameName = (a: string, b: string) => a.trim().localeCompare(b.trim(), undefined, { sensitivity: 'accent' }) === 0;

/**
 * Converts the Chickadee folder's subtree into spaces. Each folder in it is a space, each
 * folder in a space is a category. Links directly in the Chickadee folder go to an extra
 * "Unsorted" space at the end, which uses the Chickadee folder's own ID. `icons` holds the
 * favicons saved from the popup, by bookmark ID.
 */
export function toSpaces(workspace: BookmarkNode, icons: Icons = new Map()): Space[] {
  const spaces: Space[] = (workspace.children ?? []).filter(isFolder).map((folder) => ({
    id: folder.id,
    ...splitEmoji(folder.title),
    unsorted: directLinks(folder, icons),
    categories: (folder.children ?? [])
      .filter(isFolder)
      .map((category) => ({ id: category.id, title: category.title, links: allLinks(category, icons) })),
  }));

  const loose = directLinks(workspace, icons);
  if (loose.length > 0) spaces.push({ id: workspace.id, name: UNSORTED, emoji: null, unsorted: loose, categories: [] });
  return spaces;
}

/**
 * `next` with the categories and link lists of `previous` kept wherever they're the same, so
 * after the bookmarks are read again only the cards that changed update.
 */
export function keepUnchanged(next: Space[], previous: Space[] | null): Space[] {
  if (!previous) return next;
  const spaces = new Map(previous.map((space) => [space.id, space]));
  const categories = new Map(previous.flatMap((space) => space.categories).map((category) => [category.id, category]));
  return next.map((space) => {
    const unsorted = spaces.get(space.id)?.unsorted;
    return {
      ...space,
      unsorted: unsorted && sameLinks(unsorted, space.unsorted) ? unsorted : space.unsorted,
      categories: space.categories.map((category) => {
        const old = categories.get(category.id);
        return old && old.title === category.title && sameLinks(old.links, category.links) ? old : category;
      }),
    };
  });
}

// `openable` follows from the address, so it needs no comparing.
const sameLinks = (a: Link[], b: Link[]) =>
  a.length === b.length &&
  a.every((link, i) => link.id === b[i]!.id && link.title === b[i]!.title && link.url === b[i]!.url && link.icon === b[i]!.icon);

/** Where a link lives, like "Work › Repos". */
export const placeName = (space: Space, category?: Category) =>
  category ? `${space.name} › ${category.title}` : space.name === UNSORTED ? UNSORTED : `${space.name} › ${UNSORTED}`;

/** A URL written the way the browser writes it, so "https://github.com" and "https://github.com/" match. */
const urlKey = (url: string) => {
  try {
    return new URL(url).href;
  } catch {
    return url;
  }
};

const sameUrl = (a: string, b: string) => urlKey(a) === urlKey(b);

/** Every place in the workspace that already holds a link to `url`. */
export function placesOf(spaces: Space[], url: string): string[] {
  const has = (links: Link[]) => links.some((link) => sameUrl(link.url, url));
  return spaces.flatMap((space) => [
    ...(has(space.unsorted) ? [placeName(space)] : []),
    ...space.categories.filter((category) => has(category.links)).map((category) => placeName(space, category)),
  ]);
}

/**
 * For each link saved more than once, by link ID, the other places it's saved in, like
 * "💼 Work › Repos", or "this category" for another copy next to it.
 */
export function otherCopies(spaces: Space[]): Map<string, string[]> {
  const copies = new Map<string, { id: string; place: string }[]>();
  const add = (links: Link[], place: string) => {
    for (const link of links) {
      const key = urlKey(link.url);
      copies.set(key, [...(copies.get(key) ?? []), { id: link.id, place }]);
    }
  };
  for (const space of spaces) {
    add(space.unsorted, joinEmoji(space.emoji, placeName(space)));
    for (const category of space.categories) add(category.links, joinEmoji(space.emoji, placeName(space, category)));
  }
  const others = new Map<string, string[]>();
  for (const list of copies.values()) {
    if (list.length < 2) continue;
    for (const copy of list) {
      others.set(
        copy.id,
        list.filter((other) => other !== copy).map((other) => (other.place === copy.place ? 'this category' : other.place)),
      );
    }
  }
  return others;
}
