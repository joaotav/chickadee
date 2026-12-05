import { tick } from 'svelte';

/**
 * When focus is inside `leaving`, which is closing or about to be removed, moves it to
 * `target`, given what `ready` resolves to, once the page has updated. Keyboard users then
 * carry on from there instead of from the top of the page. Focus elsewhere, like where a click
 * put it, stays.
 */
export async function refocus<T>(
  leaving: Element | null | undefined,
  target: (value: T) => Element | null | undefined,
  ready?: Promise<T>,
): Promise<void> {
  if (!leaving?.contains(document.activeElement)) return;
  let value: T;
  try {
    value = (await ready) as T;
  } catch {
    return;
  }
  await tick();
  (target(value) as HTMLElement | null | undefined)?.focus();
}

/** A link row's, card's or tab's element to focus, found by its `data-id`. */
export function itemToFocus(id: string): HTMLElement | null {
  const item = document.querySelector<HTMLElement>(
    [`[role="tab"][data-id="${CSS.escape(id)}"]`, `li[data-id="${CSS.escape(id)}"]`, `.slot[data-id="${CSS.escape(id)}"]`].join(),
  );
  return item?.matches('button') ? item : (item?.querySelector<HTMLElement>('h2 button, a[href], button') ?? null);
}
