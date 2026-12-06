<script lang="ts">
  import { refocus } from '@/lib/focus';
  import { defaultTitle, type Link } from '@/lib/tree';
  import DuplicateMark from './DuplicateMark.svelte';
  import Grip from './Grip.svelte';
  import LinkForm from './LinkForm.svelte';
  import LinkIcon from './LinkIcon.svelte';
  import Menu, { type PlaceGroup } from './Menu.svelte';

  let {
    link,
    onupdate,
    ondelete,
    places = [],
    onmove,
    alsoIn = [],
  }: {
    link: Link;
    /** Changes the link's title, URL or both. Without it, the link can't be edited. */
    onupdate?: (changes: { title?: string; url?: string }) => void;
    ondelete?: () => void;
    /** The categories the link can move to, by space, and moving it to one. */
    places?: PlaceGroup[];
    onmove?: (categoryId: string) => void;
    /** The other places the link is saved in, when it's saved more than once and those are marked. */
    alsoIn?: string[];
  } = $props();

  let editing = $state(false);

  function save(url: string, title: string) {
    // An empty title goes back to the default, the same as adding a link without one.
    const newTitle = title || defaultTitle(url);
    const changes = { ...(url !== link.url && { url }), ...(newTitle !== link.title && { title: newTitle }) };
    if (Object.keys(changes).length > 0) onupdate?.(changes);
    closeForm();
  }

  let row: HTMLElement;

  // Focus in the form goes back to the ⋯ menu it was opened from.
  function closeForm() {
    void refocus(row, () => row.querySelector('.menu .toggle'));
    editing = false;
  }

  // Pressing the link drags it, as pressing its grip would. The drag only starts once the
  // pointer moves a few pixels, so a click still opens the link.
  function dragFromLink(event: MouseEvent) {
    const grip = row.querySelector('.grip');
    if (!grip || event.button !== 0) return;
    event.preventDefault();
    grip.dispatchEvent(new MouseEvent('mousedown', event));
  }
</script>

{#snippet content()}
  <LinkIcon {link} />
  <span class="text">
    <span class="title">{link.title}</span>
    <!-- Shown only with the "Title and URL" setting. The tooltip already gives the URL to screen readers. -->
    <span class="url" aria-hidden="true">{link.url.replace(/^https?:\/\//, '')}</span>
  </span>
{/snippet}

<div class="row" class:duplicate={alsoIn.length > 0 && !editing} bind:this={row}>
  {#if editing}
    <LinkForm url={link.url} title={link.title} submit="Save" onsave={save} oncancel={closeForm} />
  {:else if link.openable}
    <a class="link" href={link.url} title={`${link.title}\n${link.url}`} onmousedown={dragFromLink}>{@render content()}</a>
  {:else}
    <span
      class="link disabled"
      title={`${link.title}\n${link.url}\nOnly web links can be opened from this page.`}
      role="presentation"
      onmousedown={dragFromLink}
    >
      {@render content()}
    </span>
  {/if}
  {#if !editing}
    <Grip label="Move {link.title}" />
  {/if}
  {#if alsoIn.length > 0 && !editing}
    <DuplicateMark places={alsoIn} />
  {/if}
  {#if onupdate && !editing}
    <Menu
      label="Actions for {link.title}"
      items={[
        { label: 'Edit bookmark', onselect: () => (editing = true) },
        ...(onmove && places.length > 0 ? [{ label: 'Move to…', places: { groups: places, onpick: onmove } }] : []),
        ...(ondelete ? [{ label: 'Delete', onselect: ondelete, danger: true }] : []),
      ]}
    />
  {/if}
</div>

<style>
  .row {
    position: relative;
    display: flex;
    align-items: center;
  }
  /* The menu button sits over the end of the row and fades in with the row's highlight, on
     hover or keyboard focus, but not for the focus a click leaves on the duplicate mark. */
  .row > :global(.menu) {
    position: absolute;
    right: 6px;
    transition: opacity 0.15s;
  }
  .row:not(:hover, :has(:focus-visible)) > :global(.menu:not(.open)) {
    opacity: 0;
  }
  /* The duplicate mark sits just left of the menu button, so the button never covers it, and
     it doesn't move from under the pointer. It's a button of its own: the pointer on it
     lights only the mark. */
  .row > :global(.duplicate-mark) {
    position: absolute;
    right: 32px;
  }
  .row:has(> :global(.duplicate-mark:hover)) > :global(.menu:not(.open)) {
    opacity: 0;
  }
  .duplicate .link {
    padding-right: 60px;
  }
  /* The pointer drags the link itself, so the grip is only for the keyboard: it ignores the
     pointer and shows as an outline around the row when tabbed to. */
  .row > :global(.grip) {
    position: absolute;
    inset: 0;
    width: auto;
    height: auto;
    border-radius: 6px;
    opacity: 0;
    pointer-events: none;
  }
  .row > :global(.grip:focus-visible) {
    opacity: 1;
    outline: 2px solid var(--accent-text);
    outline-offset: 2px;
  }
  .row > :global(.menu:not(.open) .toggle:not(:hover)) {
    background: var(--row-hover);
  }
  .link {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    height: var(--row-height);
    padding: 0 8px;
    border-radius: 6px;
    background: var(--row);
    color: var(--fg);
    text-decoration: none;
    white-space: nowrap;
    transition: background 0.15s;
  }
  a.link:hover {
    background: var(--row-hover);
  }
  .disabled {
    color: var(--muted);
    cursor: default;
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .title,
  .url {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .url {
    display: none;
    color: var(--muted);
    font-size: 11px;
  }
  a.link:hover .url {
    color: var(--muted-hover);
  }
  /* Titles that take more than one line make the row grow, with the icon at the top. */
  :global(:root:is([data-titles='two-lines'], [data-titles='with-url'])) .link {
    align-items: flex-start;
    height: auto;
    min-height: var(--row-height);
    padding-block: 6px;
  }
  :global(:root:is([data-titles='two-lines'], [data-titles='with-url'])) .link > :global(.icon) {
    margin-top: 1px;
  }
  :global(:root[data-titles='two-lines']) .title {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  :global(:root[data-titles='with-url']) .url {
    display: block;
  }
</style>
