<script lang="ts">
  import { untrack } from 'svelte';
  import { defaultTitle, joinEmoji, placesOf, toWebUrl, type Space } from '@/lib/tree';
  import PlacePicker, { type PickerGroup } from './PlacePicker.svelte';

  let {
    url: initialUrl,
    title: initialTitle,
    spaces,
    categoryId: initialCategoryId,
    note,
    onsave,
    oncancel,
  }: {
    url: string;
    title: string;
    spaces: Space[];
    /** The category chosen at first. Without it, or if it no longer exists, the first one. */
    categoryId: string | undefined;
    /** Shown above the buttons, like what Undo just removed. */
    note?: string;
    onsave: (categoryId: string, url: string, title: string) => void;
    oncancel: () => void;
  } = $props();

  // The categories by space. Spaces without categories are left out.
  const groups = $derived<PickerGroup[]>(
    spaces
      .filter((space) => space.categories.length > 0)
      .map((space) => ({
        label: joinEmoji(space.emoji, space.name),
        options: space.categories.map((category) => ({
          id: category.id,
          label: category.title,
          place: joinEmoji(space.emoji, `${space.name} › ${category.title}`),
        })),
      })),
  );

  let url = $state(untrack(() => initialUrl));
  let title = $state(untrack(() => initialTitle));
  let categoryId = $state(
    untrack(() => {
      const ids = groups.flatMap((group) => group.options.map((option) => option.id));
      return initialCategoryId && ids.includes(initialCategoryId) ? initialCategoryId : ids[0]!;
    }),
  );
  let message = $state<string | null>(null);

  const webUrl = $derived(toWebUrl(url));
  // Saving again is allowed, since a page can belong in more than one category.
  const already = $derived(webUrl ? placesOf(spaces, webUrl) : []);

  const select = (input: HTMLInputElement) => input.select();

  function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!webUrl) {
      message = 'Enter a web address, like example.com';
      return;
    }
    onsave(categoryId, webUrl, title.trim() || defaultTitle(webUrl));
  }
</script>

<form {onsubmit} aria-label="Save to workspace">
  {#if already.length > 0}
    <p class="note" title="Already in {already.join(', ')}">Already in {already.join(', ')}</p>
  {/if}
  <label>
    <span>Title</span>
    <input bind:value={title} placeholder={webUrl ? defaultTitle(webUrl) : ''} {@attach select} />
  </label>
  <label>
    <span>URL</span>
    <input bind:value={url} aria-invalid={message !== null} oninput={() => (message = null)} />
  </label>
  {#if message}<p class="message" role="alert">{message}</p>{/if}
  <PlacePicker label="Category" {groups} bind:value={categoryId} />
  {#if note}<p class="undone" role="status">{note}</p>{/if}
  <div class="buttons">
    <button type="button" onclick={oncancel}>Cancel</button>
    <!-- Saving an already-saved page adds a second copy. -->
    <button type="submit" class="primary">{already.length > 0 ? 'Save anyway' : 'Save'}</button>
  </div>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  /* One line, cut short for long names. Hovering shows it whole. */
  .note {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin: 0;
    padding: 6px 10px;
    border-left: 3px solid var(--accent);
    border-radius: 4px;
    background: var(--row);
    font-size: 12px;
  }
  /* Like the "Already in" note, wrapping onto more lines instead of cutting it short. */
  .undone {
    margin: 0;
    padding: 6px 10px;
    border-left: 3px solid var(--accent);
    border-radius: 4px;
    background: var(--row);
    font-size: 12px;
    overflow-wrap: anywhere;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  label span {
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
  .message {
    margin: -6px 0 0;
    color: var(--danger);
    font-size: 11px;
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
    margin-top: 4px;
  }
  .buttons button {
    height: 30px;
    padding: 0 14px;
    border-radius: 6px;
    color: var(--muted);
  }
  .buttons button:hover {
    background: var(--row-hover);
    color: var(--fg);
  }
  .buttons .primary {
    background: var(--accent-fill);
    color: var(--bg);
    font-weight: 600;
  }
  .buttons .primary:hover {
    background: var(--accent-fill);
    color: var(--bg);
    filter: brightness(1.1);
  }
</style>
