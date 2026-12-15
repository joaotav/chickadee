<script lang="ts" module>
  export interface PickerOption {
    id: string;
    label: string;
    /** The full name shown in the box once chosen, like "💼 Work › Docs". */
    place: string;
  }

  /** Options under a heading, or without one for a plain list. */
  export interface PickerGroup {
    label: string | null;
    options: PickerOption[];
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { plain } from '@/lib/tree';

  let {
    label,
    groups,
    value = $bindable(),
  }: {
    label: string;
    groups: PickerGroup[];
    value: string;
  } = $props();

  const id = $props.id();
  let search = $state('');
  let open = $state(false);
  let active = $state(0);
  let list = $state<HTMLElement>();

  // Every word typed has to appear in the option's label or its group's label, so a space's name
  // lists all its categories.
  const shown = $derived.by(() => {
    const words = plain(search).split(/\s+/).filter(Boolean);
    return groups
      .map((group) => ({
        ...group,
        options: group.options.filter((option) => {
          const text = plain(`${group.label ?? ''} ${option.label}`);
          return words.every((word) => text.includes(word));
        }),
      }))
      .filter((group) => group.options.length > 0);
  });
  const options = $derived(shown.flatMap((group) => group.options));
  const chosen = $derived(groups.flatMap((group) => group.options).find((option) => option.id === value));
  const optionId = (option: PickerOption) => `${id}-${option.id}`;

  async function reveal() {
    await tick();
    list?.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }

  function pick(option: PickerOption) {
    value = option.id;
    open = false;
    search = '';
  }

  function onfocus() {
    open = true;
    search = '';
    active = Math.max(
      0,
      options.findIndex((option) => option.id === value),
    );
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
      if (!open) return onfocus();
      if (options.length === 0) return;
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      void reveal();
    } else if (event.key === 'Enter' && open && options[active]) {
      // Picks instead of saving. Once the list is closed, Enter submits the form.
      event.preventDefault();
      pick(options[active]!);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      open = false;
      search = '';
    }
  }
</script>

{#snippet item(option: PickerOption)}
  <!-- The box keeps the focus and handles the keys, so clicks only add the pointer. Pressing
       doesn't take the focus, which would close the list before the click. -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div
    role="option"
    id={optionId(option)}
    aria-selected={option.id === value}
    class:active={options[active]?.id === option.id}
    class:chosen={option.id === value}
    title={option.place}
    tabindex="-1"
    onmousedown={(event) => event.preventDefault()}
    onmousemove={() => (active = options.findIndex((each) => each.id === option.id))}
    onclick={() => pick(option)}
  >
    <span class="name">{option.label}</span>
    {#if option.id === value}<span class="check" aria-hidden="true">✓</span>{/if}
  </div>
{/snippet}

<div class="picker">
  <label for="{id}-box">{label}</label>
  <input
    id="{id}-box"
    role="combobox"
    aria-expanded={open}
    aria-controls="{id}-list"
    aria-autocomplete="list"
    aria-activedescendant={open && options[active] ? optionId(options[active]!) : undefined}
    autocomplete="off"
    spellcheck="false"
    value={open ? search : (chosen?.place ?? '')}
    placeholder={chosen?.place}
    {onfocus}
    onblur={() => {
      open = false;
      search = '';
    }}
    {oninput}
    {onkeydown}
  />
  {#if open}
    <div class="list" id="{id}-list" role="listbox" aria-label={label} bind:this={list}>
      {#each shown as group (group.label)}
        {#if group.label}
          <div role="group" aria-label={group.label}>
            <div class="heading" aria-hidden="true">{group.label}</div>
            {#each group.options as option (option.id)}{@render item(option)}{/each}
          </div>
        {:else}
          {#each group.options as option (option.id)}{@render item(option)}{/each}
        {/if}
      {:else}
        <div class="none">No matches</div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  label {
    color: var(--muted);
    font-size: 12px;
  }
  input {
    width: 100%;
    height: 30px;
    padding: 0 8px;
    border: 1px solid var(--field-border);
    border-radius: 6px;
    background: var(--bg);
    color: var(--fg);
    font: inherit;
    text-overflow: ellipsis;
  }
  input::placeholder {
    color: var(--muted);
  }
  /* Opens below the box and pushes what follows down, since the popup is only as tall as
     what's in it. */
  .list {
    max-height: 200px;
    padding: 4px;
    overflow-y: auto;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--bg);
  }
  .heading {
    padding: 6px 8px 2px;
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
  }
  /* A line between one space and the next, so each space name reads as the heading of the
     categories under it rather than as one more choice. */
  [role='group'] + [role='group'] {
    margin-top: 4px;
    padding-top: 2px;
    border-top: 1px solid var(--border);
  }
  [role='option'] {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 8px;
    border-radius: 4px;
    cursor: pointer;
  }
  [role='group'] [role='option'] {
    padding-left: 16px;
  }
  .active {
    background: var(--row-hover);
  }
  /* One line, cut short for long names. The tooltip shows the whole place. */
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chosen .name {
    font-weight: 600;
  }
  .check {
    margin-left: auto;
    color: var(--accent-text);
  }
  .none {
    padding: 5px 8px;
    color: var(--muted);
  }
</style>
