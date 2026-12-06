// PROTOTYPE for #119: where Undo sits on the popup's "Saved" screen. Throwaway: it lives only on
// the prototype/undo-save branch.

export const VARIANTS = {
  a: { name: 'Stack', hint: 'A third full-width button: Go to category, Undo, Dismiss' },
  b: { name: 'By the place', hint: 'A small text button at the end of the "in Space › Category" line' },
  c: { name: 'Split row', hint: 'Go to category across, Undo and Dismiss side by side below it' },
  d: { name: 'In the heading', hint: '"Saved" with Undo beside it, like a toast' },
  e: { name: 'No Dismiss', hint: 'Undo in place of Dismiss, which goes: clicking outside, Esc and the countdown close the popup' },
} as const;

export type Variant = keyof typeof VARIANTS;

const key = 'prototype:undo-save';
const stored = localStorage.getItem(key);

export const proto = $state({
  variant: (stored && stored in VARIANTS ? stored : 'a') as Variant,
});

export function cycle(by: number) {
  const keys = Object.keys(VARIANTS) as Variant[];
  proto.variant = keys[(keys.indexOf(proto.variant) + by + keys.length) % keys.length]!;
  localStorage.setItem(key, proto.variant);
}
