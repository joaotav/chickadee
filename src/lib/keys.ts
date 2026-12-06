/** The key Macs use where other systems use Ctrl, as it's written in key hints. */
export const modKey = () => (/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl');

/**
 * The key pressed for a single-key shortcut, like "/" or "1", or null when the press is meant for
 * something else: typing in a field, a window open over the page, or a combination with Ctrl, Alt
 * or Cmd. AltGr doesn't count as Ctrl and Alt, though Windows reports it as both, since some
 * keyboard layouts need it to type "/".
 */
export function shortcutKey(event: KeyboardEvent): string | null {
  if (event.defaultPrevented) return null;
  // Usually an element, but not always the page's: the window or the document when nothing has focus.
  const target = event.target;
  if (target instanceof Element && target.closest('input, textarea, select, [contenteditable], dialog')) return null;
  const altGr = event.getModifierState('AltGraph');
  if (event.metaKey || (!altGr && (event.ctrlKey || event.altKey))) return null;
  return event.key;
}
