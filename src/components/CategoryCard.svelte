<script lang="ts">
  import { dragHandleZone, type DndEvent } from 'svelte-dnd-action';
  import { flip } from 'svelte/animate';
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import { refocus } from '@/lib/focus';
  import { outside } from '@/lib/outside';
  import { sameName, type Link } from '@/lib/tree';
  import AddLink from './AddLink.svelte';
  import Grip from './Grip.svelte';
  import InlineInput from './InlineInput.svelte';
  import LinkItem from './LinkItem.svelte';
  import Menu, { type PlaceGroup } from './Menu.svelte';

  let {
    id,
    title,
    links,
    collapsed,
    ontoggle,
    onrename,
    taken = [],
    ondelete,
    onopenall,
    onadd,
    onupdatelink,
    ondeletelink,
    onmovelink,
    spaces = [],
    onmove,
    linkPlaces = [],
    onmovelinkto,
    alsoIn = new Map(),
  }: {
    id: string;
    title: string;
    links: Link[];
    collapsed: boolean;
    ontoggle: () => void;
    /** Without these, the category can't be renamed, deleted or moved, like the "Unsorted" card. */
    onrename?: (title: string) => void;
    /** The names of the other categories in its space, which it can't be renamed to. */
    taken?: string[];
    ondelete?: () => void;
    /** Receives the URLs to open, after asking first when there are many. */
    onopenall: (urls: string[]) => void;
    onadd: (url: string, title: string) => void;
    onupdatelink: (id: string, changes: { title?: string; url?: string }) => void;
    ondeletelink: (link: Link) => void;
    /** A link dropped into this card, to go before `before`, or at the end without it. */
    onmovelink: (id: string, before: string | undefined) => void;
    /**
     * The spaces the category can move to, and moving it to one. When that space has a
     * category of the same name, `onmove` returns a question instead, and the merge to do
     * if the answer is Merge.
     */
    spaces?: PlaceGroup[];
    onmove?: (spaceId: string) => { question: string; detail: string; merge: () => void } | undefined;
    /** The categories its links can move to, by space, and moving a link to one. */
    linkPlaces?: PlaceGroup[];
    onmovelinkto?: (link: Link, categoryId: string) => void;
    /** For each link saved more than once, by ID, the other places it's saved in. */
    alsoIn?: Map<string, string[]>;
  } = $props();

  // A link can move to any category but its own.
  const otherPlaces = $derived(
    linkPlaces
      .map((group) => ({ ...group, places: group.places.filter((place) => place.id !== id) }))
      .filter((group) => group.places.length > 0),
  );

  // Follows the dragged link around, until the move is saved and the links come back from
  // the browser.
  let rows = $derived(links);
  // With reduced motion, links jump to their new order and the card opens or closes at once.
  const motionMs = $derived(prefersReducedMotion.current ? 0 : 150);

  function drop({ detail }: CustomEvent<DndEvent<Link>>) {
    rows = detail.items;
    const ids = rows.map((link) => link.id);
    const index = ids.indexOf(detail.info.id);
    // The card a link was dragged out of gets the event too.
    if (index === -1) return;
    if (ids.join() === links.map((link) => link.id).join()) return;
    onmovelink(detail.info.id, ids[index + 1]);
  }

  let renaming = $state(false);

  // Opening more tabs than this at once asks first.
  const CONFIRM_OVER = 10;
  // Only web links open, the same as clicking them.
  const urls = $derived(links.filter((link) => link.openable).map((link) => link.url));
  // A question asked on the card before acting, with a button to go ahead and one to cancel.
  // One with a detail, saying why it asks, shows as a heading with the detail under it.
  let asking = $state<{ label: string; question: string; detail?: string; answer: string; onanswer: () => void } | null>(null);

  function openAll() {
    if (urls.length > CONFIRM_OVER) {
      asking = { label: 'Open all bookmarks', question: `Open ${urls.length} tabs?`, answer: 'Open', onanswer: () => onopenall(urls) };
    } else {
      onopenall(urls);
    }
  }

  function moveTo(spaceId: string) {
    const merging = onmove?.(spaceId);
    if (merging) {
      const onanswer = () => {
        leaveCard();
        merging.merge();
      };
      asking = { label: `Merge ${title}`, question: merging.question, detail: merging.detail, answer: 'Merge', onanswer };
    } else {
      leaveCard();
    }
  }

  let card: HTMLElement;

  // The card is going away: focus in it moves to the next card's header, or the one before.
  function leaveCard() {
    const slot = card.parentElement!;
    const other = slot.nextElementSibling ?? slot.previousElementSibling;
    const next = other?.querySelector('h2 button') ?? other?.querySelector('button');
    void refocus(card, () => next);
  }

  // A link's row is going away: focus in it moves to the next link, the one before, or
  // + Add bookmark.
  function leaveRow() {
    const row = document.activeElement?.closest('li');
    if (!row || !card.contains(row)) return;
    const next =
      (row.nextElementSibling ?? row.previousElementSibling)?.querySelector('a[href], button') ?? card.querySelector('.add button');
    void refocus(row, () => next);
  }

  // Focus in the name field goes back to the header.
  function closeRename() {
    void refocus(header, () => header.querySelector('h2 button'));
    renaming = false;
  }

  const focus = (button: HTMLButtonElement) => button.focus();

  let header: HTMLElement;

  // Pressing the header drags the card, as pressing its grip would. The drag only starts once
  // the pointer moves a few pixels, so a click still collapses the card.
  function dragFromHeader(event: MouseEvent) {
    const grip = header.querySelector('.grip');
    if (!grip || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    grip.dispatchEvent(new MouseEvent('mousedown', event));
  }

  const items = $derived([
    ...(urls.length > 0 ? [{ label: 'Open all bookmarks', onselect: openAll }] : []),
    ...(onrename ? [{ label: 'Rename', onselect: () => (renaming = true) }] : []),
    ...(onmove && spaces.length > 0 ? [{ label: 'Move to…', places: { groups: spaces, onpick: moveTo } }] : []),
    ...(ondelete
      ? [
          {
            label: 'Delete',
            onselect: () => {
              leaveCard();
              ondelete();
            },
            danger: true,
          },
        ]
      : []),
  ]);
</script>

<section class="card" class:collapsed bind:this={card}>
  <div class="header" class:draggable={ondelete} bind:this={header}>
    {#if ondelete && !renaming}
      <Grip label="Move {title}" />
    {/if}
    {#if renaming}
      <InlineInput
        value={title}
        label="Category name"
        onsave={(text) => {
          const clash = taken.find((other) => sameName(other, text));
          if (clash) return `There's already a category called “${clash}”`;
          onrename?.(text);
          closeRename();
        }}
        oncancel={closeRename}
      />
    {:else}
      <h2>
        <button aria-expanded={!collapsed} aria-controls="links-{id}" onclick={ontoggle} onmousedown={dragFromHeader}>
          <span class="title">{title}</span>
          <span class="count">{links.length}</span>
          <span class="chevron">
            <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" /></svg>
          </span>
        </button>
      </h2>
      {#if items.length > 0}
        <Menu label="Actions for {title}" {items} />
      {/if}
    {/if}
  </div>
  {#if asking}
    {@const { label, question, detail, answer, onanswer } = asking}
    <!-- The listener catches Escape from the buttons inside, which are interactive. -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="confirm"
      class:detailed={detail}
      role="group"
      aria-label={label}
      {@attach outside(() => (asking = null))}
      onkeydown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          asking = null;
        }
      }}
    >
      {#if detail}
        <strong>{question}</strong>
        <span class="detail">{detail}</span>
      {:else}
        <span class="question">{question}</span>
      {/if}
      <span class="answers">
        <button
          class="primary"
          onclick={() => {
            onanswer();
            asking = null;
          }}
          {@attach focus}
        >
          {answer}
        </button>
        <button onclick={() => (asking = null)}>Cancel</button>
      </span>
    </div>
  {/if}
  {#if !collapsed}
    <div id="links-{id}" class="body" transition:slide={{ duration: motionMs }}>
      <div class="links">
        <ul
          aria-label="Bookmarks in {title}"
          use:dragHandleZone={{
            items: rows,
            type: 'link',
            flipDurationMs: motionMs,
            zoneTabIndex: -1,
            dropTargetStyle: {},
            useCursorForDetection: true,
          }}
          onconsider={({ detail }) => (rows = detail.items)}
          onfinalize={drop}
        >
          {#each rows as link (link.id)}
            <li aria-label={link.title} data-id={link.id} animate:flip={{ duration: motionMs }}>
              <LinkItem
                {link}
                onupdate={(changes) => onupdatelink(link.id, changes)}
                ondelete={() => {
                  leaveRow();
                  ondeletelink(link);
                }}
                places={otherPlaces}
                onmove={onmovelinkto &&
                  ((categoryId) => {
                    leaveRow();
                    onmovelinkto(link, categoryId);
                  })}
                alsoIn={alsoIn.get(link.id)}
              />
            </li>
          {/each}
        </ul>
        <!-- Outside the list, which may only hold links. The empty list still takes a row, so links can be dropped in. -->
        {#if rows.length === 0}
          <p class="empty">No bookmarks yet</p>
        {/if}
      </div>
      <div class="add"><AddLink {onadd} /></div>
    </div>
  {/if}
</section>

<style>
  /* Fit content sizing: as wide as the longest link, between one and two card widths. */
  .card {
    width: max-content;
    min-width: var(--card-width);
    max-width: calc(2 * var(--card-width) + 16px);
    padding: var(--card-padding);
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
  }
  /* Fixed sizing, and Masonry: the card fills its grid column. */
  :global(:root[data-sizing='fixed']) .card,
  :global(:root[data-layout='masonry']) .card {
    width: auto;
    min-width: 0;
    max-width: none;
  }
  .header {
    position: relative;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .header:not(:hover, :focus-within) > :global(.menu:not(.open)) {
    opacity: 0;
  }
  /* The pointer drags the header itself, so the grip is only for the keyboard: it ignores the
     pointer and shows as an outline around the header when tabbed to. */
  .header > :global(.grip) {
    position: absolute;
    inset: 0;
    width: auto;
    height: auto;
    border-radius: 6px;
    opacity: 0;
    pointer-events: none;
  }
  .header > :global(.grip:focus-visible) {
    opacity: 1;
    outline: 2px solid var(--accent-text);
    outline-offset: 2px;
  }
  .draggable button {
    cursor: grab;
  }
  h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 13px;
    font-weight: 600;
  }
  button {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    padding: 2px 4px;
    border-radius: 6px;
    text-align: left;
  }
  /* Points up while the card is open, and down while it's collapsed. */
  .chevron {
    display: grid;
    flex: none;
    place-items: center;
    width: 20px;
    height: 20px;
    margin-left: 6px;
    border-radius: 50%;
  }
  .chevron svg {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: var(--muted);
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
    transform: rotate(180deg);
    transition: transform 150ms;
  }
  .collapsed .chevron svg {
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .chevron svg {
      transition: none;
    }
  }
  button:hover .chevron {
    background: var(--row-hover);
  }
  button:hover .chevron svg {
    stroke: var(--fg);
  }
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .count {
    margin-left: auto;
    padding-left: 8px;
    color: var(--muted);
    font-size: 11px;
    font-weight: 400;
  }
  /* The gap below the header is padding inside the sliding part, so it folds away too. */
  .body {
    padding-top: 8px;
  }
  .links {
    position: relative;
  }
  ul {
    min-height: var(--row-height);
    display: flex;
    flex-direction: column;
    gap: var(--row-gap);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* Halfway between the last bookmark and the card's edge: lower by half the difference
     between the card's padding and the gap between bookmarks, and the card's padding below it
     less by as much, so the card keeps its height. */
  .add {
    --shift: calc((var(--card-padding) - var(--row-gap)) / 2);
    margin-top: calc(var(--row-gap) + var(--shift));
    margin-bottom: calc(-1 * var(--shift));
  }
  /* Takes the card's width without widening it. */
  .confirm {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 0;
    min-width: 100%;
    margin-top: 8px;
    padding: 6px 6px 6px 10px;
    border: 1px solid var(--accent);
    border-radius: 8px;
  }
  .confirm .question {
    flex: 1;
  }
  .confirm .answers {
    display: flex;
    gap: 6px;
  }
  /* A heading and the detail under it, then the buttons on a row of their own. */
  .confirm.detailed {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    padding: 8px 8px 8px 10px;
    line-height: 1.4;
  }
  .confirm.detailed strong {
    font-weight: 600;
  }
  .confirm .detail {
    margin-top: 2px;
    color: var(--muted);
    font-size: 12px;
  }
  .confirm.detailed .answers {
    justify-content: flex-end;
    margin-top: 8px;
  }
  .confirm button {
    width: auto;
    height: 26px;
    padding: 0 10px;
    color: var(--muted);
  }
  .confirm button:hover {
    background: var(--row-hover);
    color: var(--fg);
  }
  .confirm .primary {
    background: var(--accent-fill);
    color: var(--bg);
    font-weight: 600;
  }
  .confirm .primary:hover {
    background: var(--accent-fill);
    color: var(--bg);
    filter: brightness(1.1);
  }
  .empty {
    position: absolute;
    top: 0;
    left: 0;
    margin: 0;
    padding: 0 8px;
    color: var(--muted);
    line-height: var(--row-height);
    pointer-events: none;
  }
</style>
