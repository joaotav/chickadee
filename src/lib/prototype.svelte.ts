// PROTOTYPE for searching categories when saving from the popup (#100), with Unsorted as a
// choice (#98) and the list in the theme's colors (#101). Throwaway: it lives only on the
// prototype/category-picker branch.

export const VARIANTS = {
  a: { name: 'Opens when clicked', hint: 'The box shows the category. Click or tab into it for the list, then type to narrow it.' },
  b: { name: 'Always open', hint: 'A search box with the list always shown below it.' },
  c: { name: 'Opens when typing', hint: 'The box shows the category. The list appears once you type.' },
} as const;

export type Variant = keyof typeof VARIANTS;

const KEY = 'prototype:category-picker';
let saved: string | null = null;
try {
  saved = localStorage.getItem(KEY);
} catch {
  // Storage blocked: start with A.
}

export const proto = $state({
  variant: (saved && saved in VARIANTS ? saved : 'a') as Variant,
});

export function remember(variant: Variant) {
  try {
    localStorage.setItem(KEY, variant);
  } catch {
    // Not remembered.
  }
}
