<script lang="ts">
  import { modKey } from '@/lib/keys';

  let dialog: HTMLDialogElement;
  const mod = modKey();

  /** Opens the window. Closing it gives focus back to what had it. */
  export function show() {
    dialog.showModal();
  }
</script>

<!-- A click outside the window lands on the dialog itself, which only its backdrop shows. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
  bind:this={dialog}
  aria-labelledby="shortcuts-heading"
  onclick={(event) => event.target === dialog && dialog.close()}
  onkeydown={(event) => {
    // Esc closes only the window, not the Settings panel or a menu behind it.
    if (event.key === 'Escape') event.stopPropagation();
  }}
>
  <div class="content">
    <h2 id="shortcuts-heading">Keyboard shortcuts</h2>
    <section>
      <h3>General navigation</h3>
      <dl>
        <dt><kbd>/</kbd></dt>
        <dd>Search across all spaces</dd>
        <dt><kbd>1</kbd>–<kbd>9</kbd></dt>
        <dd>Switch to space 1–9</dd>
        <dt><kbd>{mod}</kbd>+<kbd>Click</kbd></dt>
        <dd>Open a bookmark in a new tab</dd>
        <dt><kbd>{mod}</kbd>+<kbd>Z</kbd></dt>
        <dd>Undo, while a message offers it</dd>
      </dl>
    </section>
    <section>
      <h3>Search box</h3>
      <dl>
        <dt><kbd>↑</kbd> <kbd>↓</kbd></dt>
        <dd>Select a bookmark</dd>
        <dt><kbd>↵</kbd></dt>
        <dd>Open in the current tab</dd>
        <dt><kbd>{mod}</kbd>+<kbd>↵</kbd></dt>
        <dd>Open in a new tab</dd>
        <dt><kbd>Esc</kbd></dt>
        <dd>Clear the search box</dd>
      </dl>
    </section>
    <section>
      <h3>Rearranging bookmarks, categories and spaces</h3>
      <dl>
        <dt><kbd>Tab</kbd></dt>
        <dd>Select the next item</dd>
        <dt><kbd>Shift</kbd>+<kbd>Tab</kbd></dt>
        <dd>Select the previous item</dd>
        <dt><kbd>Space</kbd></dt>
        <dd>Pick up or drop the selected item</dd>
        <dt><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd></dt>
        <dd>Move the picked-up item</dd>
      </dl>
    </section>
    <div class="actions">
      <button onclick={() => dialog.close()}>Close</button>
    </div>
  </div>
</dialog>

<style>
  dialog {
    width: 540px;
    max-width: calc(100vw - 32px);
    max-height: calc(100vh - 32px);
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
    box-shadow: 0 12px 32px #0006;
    color: var(--fg);
    /* A bit bigger than the page, as it's for reading. */
    font-size: 15px;
  }
  dialog::backdrop {
    background: #0006;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
  }
  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
  }
  /* Like the Settings panel's group names. */
  h3 {
    margin: 0 0 6px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  /* The same width for the keys in every group, so what they do lines up. */
  dl {
    display: grid;
    grid-template-columns: 185px 1fr;
    gap: 6px 16px;
    margin: 0;
  }
  dt {
    display: flex;
    align-items: center;
    gap: 3px;
    color: var(--muted);
    font-size: 13px;
    white-space: nowrap;
  }
  dd {
    margin: 0;
  }
  /* Like the keys under the search results. */
  kbd {
    min-width: 16px;
    padding: 0 4px;
    border: 1px solid var(--border);
    border-radius: 4px;
    background: var(--bg);
    color: var(--fg);
    font: inherit;
    line-height: 20px;
    text-align: center;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
  }
  .actions button {
    height: 28px;
    padding: 0 12px;
    border: 1px solid var(--border);
    border-radius: 7px;
    color: var(--muted);
  }
  .actions button:hover {
    background: var(--row);
    color: var(--fg);
  }
</style>
