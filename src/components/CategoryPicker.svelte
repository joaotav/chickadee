<script lang="ts">
  // PROTOTYPE for searching categories when saving (#100), with Unsorted first (#98) and the
  // list in the theme's colors (#101). Throwaway: it lives only on the prototype/category-picker
  // branch. The variants differ only in when the list shows.
  import { tick } from 'svelte';
  import type { Variant } from '@/lib/prototype.svelte';
  import { joinEmoji, type Space } from '@/lib/tree';

  let {
    spaces,
    rootId,
    value = $bindable(),
    variant,
  }: {
    spaces: Space[];
    /** The Workspace folder, where Unsorted links go. */
    rootId: string;
    value: string;
    variant: Variant;
  } = $props();

  type Option = { id: string; label: string; place: string };
  type Group = { label: string | null; options: Option[] };

  const UNSORTED: Option = { id: '', label: '📥 Unsorted', place: '📥 Unsorted' };
  const all = $derived<Group[]>([
    { label: null, options: [{ ...UNSORTED, id: rootId }] },
    ...spaces
      .filter((space) => space.id !== rootId && space.categories.length > 0)
      .map((space) => ({
        label: joinEmoji(space.emoji, space.name),
        options: space.categories.map((category) => ({
          id: category.id,
          label: category.title,
          place: joinEmoji(space.emoji, `${space.name} › ${category.title}`),
        })),
      })),
  ]);

  // Lowercase and without accents, as in Move to…, and matching the space's name too.
  const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  let search = $state('');
  let open = $state(false);
  let active = $state(0);
  let list = $state<HTMLElement>();

  const groups = $derived.by(() => {
    const words = plain(search).split(/\s+/).filter(Boolean);
    return all
      .map((group) => ({
        ...group,
        options: group.options.filter((option) => {
          const text = plain(`${group.label ?? 'sort later'} ${option.label}`);
          return words.every((word) => text.includes(word));
        }),
      }))
      .filter((group) => group.options.length > 0);
  });
  const options = $derived(groups.flatMap((group) => group.options));
  const chosen = $derived(all.flatMap((group) => group.options).find((option) => option.id === value));
  const shown = $derived(variant === 'b' || (open && (variant === 'a' || search !== '')));

  async function reveal() {
    await tick();
    list?.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }

  function pick(id: string) {
    value = id;
    search = '';
    open = false;
  }

  function onfocus() {
    open = true;
    search = '';
    active = Math.max(0, options.findIndex((option) => option.id === value));
    void reveal();
  }

  function oninput(event: Event) {
    search = (event.target as HTMLInputElement).value;
    open = true;
    active = 0;
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open = true;
      if (options.length === 0) return;
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      void reveal();
    } else if (event.key === 'Enter' && shown && options[active] && (variant !== 'b' || search !== '')) {
      // Picks instead of saving. Once the list is closed, Enter saves.
      event.preventDefault();
      pick(options[active]!.id);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      open = false;
      search = '';
    }
  }

  // Shows the chosen category in the always-open list.
  $effect(() => {
    if (variant === 'b' && list) {
      active = Math.max(0, options.findIndex((option) => option.id === value));
      void reveal();
    }
  });
</script>

<div class="picker">
  <span class="label" id="category-label">Category</span>
  <input
    role="combobox"
    aria-labelledby="category-label"
    aria-expanded={shown}
    aria-controls="category-list"
    autocomplete="off"
    value={variant === 'b' || open ? search : (chosen?.place ?? '')}
    placeholder={variant === 'b' ? 'Search categories' : chosen?.place}
    {onfocus}
    onblur={() => {
      open = false;
      search = '';
    }}
    {oninput}
    {onkeydown}
  />
  {#if shown}
    <ul class="list" class:tall={variant === 'b'} id="category-list" role="listbox" bind:this={list}>
      {#each groups as group (group.label)}
        {#if group.label}
          <li class="group" role="presentation">{group.label}</li>
        {/if}
        {#each group.options as option (option.id)}
          <!-- Keeps the focus in the box, so a click doesn't close the list first. -->
          <li
            role="option"
            aria-selected={option.id === value}
            class:active={options[active]?.id === option.id}
            class:chosen={option.id === value}
            title={option.place}
            onmousedown={(event) => event.preventDefault()}
            onclick={() => pick(option.id)}
          >
            <span class="name">{option.label}</span>
            {#if option.id === rootId}<span class="hint">sort later</span>{/if}
            {#if option.id === value}<span class="check" aria-hidden="true">✓</span>{/if}
          </li>
        {/each}
      {:else}
        <li class="none">No matches</li>
      {/each}
    </ul>
  {/if}
  {#if variant === 'b'}
    <span class="current">Saving to <strong>{chosen?.place}</strong></span>
  {/if}
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .label {
    color: var(--muted);
    font-size: 12px;
  }
  input {
    width: 100%;
    height: 30px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: 6px;
    outline: none;
    background: var(--bg);
    color: var(--fg);
    font: inherit;
  }
  input:focus {
    border-color: var(--accent);
  }
  input::placeholder {
    color: var(--muted);
  }
  .list {
    max-height: 200px;
    margin: 0;
    padding: 4px;
    overflow-y: auto;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--bg);
    list-style: none;
  }
  .tall {
    max-height: 168px;
  }
  .group {
    padding: 6px 8px 2px;
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
  }
  [role='option'] {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 8px 5px 16px;
    border-radius: 4px;
    cursor: pointer;
  }
  [role='option']:first-child {
    padding-left: 8px;
  }
  .active {
    background: var(--row-hover);
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hint {
    color: var(--muted);
    font-size: 11px;
  }
  .chosen .name {
    font-weight: 600;
  }
  .check {
    margin-left: auto;
    color: var(--accent);
  }
  .none {
    padding: 5px 8px;
    color: var(--muted);
  }
  .current {
    overflow: hidden;
    color: var(--muted);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .current strong {
    color: var(--fg);
    font-weight: 500;
  }
</style>
