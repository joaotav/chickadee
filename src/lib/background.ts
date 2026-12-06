import { browser } from 'wxt/browser';

/** Where the picture shows, with the label the settings panel shows for each. */
export const PLACES = { page: 'Whole page', bar: 'Top bar only', body: 'Below the top bar' } as const;

/**
 * A picture of the person's own behind the page. It stays on this computer: a picture is too
 * big for the browser's sync, so where it shows and how faded it is stay with it.
 */
export interface Background {
  /** The picture, as a data: URL. */
  picture: string;
  place: keyof typeof PLACES;
  /** How much of the theme's background color covers the picture, from 0 to FADE_MAX percent. */
  fade: number;
}

export const FADE_MAX = 90;
export const FADE_DEFAULT = 50;
/** A chosen picture is made to fit in a square this many pixels wide, enough for most screens. */
const MAX_SIDE = 1920;

// Where and how faded, and the picture on its own, so that moving the fade's slider doesn't
// write the whole picture again each time.
const BACKGROUND_KEY = 'background';
const PICTURE_KEY = 'backgroundPicture';

/** Reads a stored background. Null without a picture; a bad place or fade falls back to its default. */
export function toBackground(value: unknown): Background | null {
  if (typeof value !== 'object' || value === null) return null;
  const { picture, place, fade } = value as Record<string, unknown>;
  if (typeof picture !== 'string' || !picture.startsWith('data:image/')) return null;
  return {
    picture,
    place: typeof place === 'string' && Object.hasOwn(PLACES, place) ? (place as Background['place']) : 'page',
    fade: typeof fade === 'number' && fade >= 0 && fade <= FADE_MAX ? fade : FADE_DEFAULT,
  };
}

/** Puts the two stored parts together. */
const join = (options: unknown, picture: unknown) => toBackground({ ...(typeof options === 'object' ? options : null), picture });

export async function getBackground(): Promise<Background | null> {
  const stored = await browser.storage.local.get([BACKGROUND_KEY, PICTURE_KEY]);
  return join(stored[BACKGROUND_KEY], stored[PICTURE_KEY]);
}

/** Saves the background, or removes it with null. The picture is only written when it differs from `previous`. */
export async function setBackground(background: Background | null, previous: Background | null = null): Promise<void> {
  if (!background) return browser.storage.local.remove([BACKGROUND_KEY, PICTURE_KEY]);
  const { picture, ...options } = background;
  await browser.storage.local.set({ [BACKGROUND_KEY]: options, ...(picture !== previous?.picture && { [PICTURE_KEY]: picture }) });
}

/**
 * The background this page last applied. Extension storage only answers after a new tab has
 * already drawn, so this synchronous copy in the page's `localStorage` lets it draw with the
 * picture from the start, as `getCachedSettings` does for the theme.
 */
export function getCachedBackground(): Background | null {
  try {
    return join(JSON.parse(localStorage.getItem(BACKGROUND_KEY) ?? 'null'), localStorage.getItem(PICTURE_KEY));
  } catch {
    // Unreadable copy, or storage blocked by the browser's privacy settings.
    return null;
  }
}

export function cacheBackground(background: Background | null): void {
  try {
    if (!background) {
      localStorage.removeItem(BACKGROUND_KEY);
      localStorage.removeItem(PICTURE_KEY);
      return;
    }
    const { picture, ...options } = background;
    localStorage.setItem(BACKGROUND_KEY, JSON.stringify(options));
    if (localStorage.getItem(PICTURE_KEY) !== picture) localStorage.setItem(PICTURE_KEY, picture);
  } catch {
    // Too big for the copy, or storage is blocked: new tabs then show the picture a moment late.
  }
}

/**
 * Calls `onChange` whenever the background changes, from this tab or another open one. A
 * change says only what changed, so the rest comes from `current`, the background shown now.
 * Returns a function that stops listening.
 */
export function watchBackground(current: () => Background | null, onChange: (background: Background | null) => void): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    if (area !== 'local' || !(BACKGROUND_KEY in changes || PICTURE_KEY in changes)) return;
    const shown = current();
    const options = BACKGROUND_KEY in changes ? changes[BACKGROUND_KEY]!.newValue : shown && { place: shown.place, fade: shown.fade };
    onChange(join(options, PICTURE_KEY in changes ? changes[PICTURE_KEY]!.newValue : shown?.picture));
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

/**
 * Shows the background on the page, or today's plain page with null. The stylesheets pick the
 * place from `data-picture` on <html>, and read the picture and the fade from two variables.
 */
export function applyBackground(background: Background | null): void {
  const root = document.documentElement;
  if (!background) {
    delete root.dataset.picture;
    root.style.removeProperty('--picture');
    root.style.removeProperty('--fade');
    return;
  }
  root.dataset.picture = background.place;
  root.style.setProperty('--picture', `url("${background.picture}")`);
  root.style.setProperty('--fade', `${background.fade}%`);
}

/**
 * Turns a picture file into a data: URL small enough to keep: scaled down to fit MAX_SIDE and
 * saved again as a JPEG, which also leaves out what the file says about where and when it was
 * taken. Rejects if the file isn't a picture the browser can read.
 */
export async function shrinkPicture(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / image.width, MAX_SIDE / image.height);
  const canvas = Object.assign(document.createElement('canvas'), {
    width: Math.round(image.width * scale),
    height: Math.round(image.height * scale),
  });
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
