// The Masonry layout (#172): cards in columns, each right under the card above it. Native CSS
// masonry is only in Safari so far, and a grid of 1px rows, one per pixel of height, stops at
// 10,000 lines in Firefox, hiding cards past that under others. So the cards are placed here.

/** How long a card takes to slide to its new place, as long as other moves on the page. */
const SLIDE_MS = 150;

/** Where each card goes, in order: into the shortest column, the leftmost of equals. */
export function place(heights: number[], columns: number, gap: number): { spots: { column: number; top: number }[]; height: number } {
  const bottoms = Array<number>(columns).fill(0);
  const spots = heights.map((height) => {
    const column = bottoms.indexOf(Math.min(...bottoms));
    const top = bottoms[column]!;
    // A card not drawn yet takes no room, and adds no gap either.
    if (height > 0) bottoms[column] = top + height + gap;
    return { column, top };
  });
  return { spots, height: Math.max(0, ...bottoms.map((bottom) => bottom - gap)) };
}

/**
 * Lays out a container's children as Masonry cards, in columns of at least the page's card
 * width, the gap between columns also going between cards. Places them again whenever one is
 * added, removed, moved or resized, or the container is. Cards already placed slide to their new
 * place, unless the person asked for less motion, and new ones appear in theirs. Returns a
 * function that undoes it.
 */
export function masonry(container: HTMLElement): () => void {
  const slots = () => [...container.children] as HTMLElement[];
  const placed = new WeakSet<HTMLElement>();
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function layout() {
    const style = getComputedStyle(container);
    const gap = parseFloat(style.columnGap) || 0;
    const cardWidth = parseFloat(style.getPropertyValue('--card-width'));
    const width = container.clientWidth;
    const columns = Math.max(1, Math.floor((width + gap) / (cardWidth + gap)));
    const columnWidth = (width - gap * (columns - 1)) / columns;
    const items = slots();
    for (const slot of items) {
      slot.style.position = 'absolute';
      slot.style.width = `${columnWidth}px`;
    }
    // The height it takes up, not the one shown, which an animation may be scaling.
    const { spots, height } = place(
      items.map((slot) => slot.offsetHeight),
      columns,
      gap,
    );
    items.forEach((slot, i) => {
      slot.style.transition = placed.has(slot) && !still.matches ? `top ${SLIDE_MS}ms, left ${SLIDE_MS}ms` : 'none';
      placed.add(slot);
      slot.style.left = `${spots[i]!.column * (columnWidth + gap)}px`;
      slot.style.top = `${spots[i]!.top}px`;
    });
    container.style.height = `${height}px`;
  }

  // Watches every card's size, and the list for cards coming, going or changing places.
  const sizes = new ResizeObserver(layout);
  sizes.observe(container);
  for (const slot of slots()) sizes.observe(slot);
  const list = new MutationObserver((changes) => {
    for (const change of changes) for (const node of change.addedNodes) if (node instanceof HTMLElement) sizes.observe(node);
    layout();
  });
  list.observe(container, { childList: true });
  container.style.position = 'relative';
  layout();

  return () => {
    sizes.disconnect();
    list.disconnect();
    container.style.position = container.style.height = '';
    for (const slot of slots()) slot.style.position = slot.style.width = slot.style.left = slot.style.top = slot.style.transition = '';
  };
}
