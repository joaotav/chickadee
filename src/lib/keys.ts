const isMac = () => /Mac/.test(navigator.platform);

/** The key Macs use where other systems use Ctrl, as it's written in key hints. */
export const modKey = () => (isMac() ? '⌘' : 'Ctrl');

// Typing goes to these, and so do their own shortcuts. The keyboard shortcuts window counts too.
// A key press usually comes from an element, but not always: from the window or the document when
// nothing has focus.
const TYPING = 'input, textarea, select, [contenteditable], dialog';
const typing = (event: KeyboardEvent) => event.target instanceof Element && event.target.closest(TYPING) !== null;

/**
 * The key pressed for a single-key shortcut, like "/" or "1", or null when the press is meant for
 * something else: typing in a field, a window open over the page, or a combination with Ctrl, Alt
 * or Cmd. AltGr doesn't count as Ctrl and Alt, though Windows reports it as both, since some
 * keyboard layouts need it to type "/".
 */
export function shortcutKey(event: KeyboardEvent): string | null {
  if (event.defaultPrevented || typing(event)) return null;
  const altGr = event.getModifierState('AltGraph');
  if (event.metaKey || (!altGr && (event.ctrlKey || event.altKey))) return null;
  return event.key;
}

/**
 * Whether a key press is Ctrl+Z, or Cmd+Z on a Mac, outside a text field, where it undoes the
 * typing instead. With Shift it would be redo, which there isn't.
 */
export function isUndo(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.shiftKey || event.altKey || typing(event)) return false;
  const modifier = isMac() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return modifier && event.key.toLowerCase() === 'z';
}
