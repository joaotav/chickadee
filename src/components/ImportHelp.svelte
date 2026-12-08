<script lang="ts">
  // PROTOTYPE (#138): what Import reads and how it arranges a file, from the empty page.
  let { onimport }: { onimport: () => void } = $props();

  let dialog: HTMLDialogElement;

  /** Opens the window. Closing it gives focus back to what had it. */
  export function show() {
    dialog.showModal();
  }
</script>

<!-- A click outside the window lands on the dialog itself, which only its backdrop shows. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-labelledby="import-help-heading" onclick={(event) => event.target === dialog && dialog.close()}>
  <div class="content">
    <h2 id="import-help-heading">Importing bookmarks</h2>
    <section>
      <h3>What you can import</h3>
      <p>A bookmarks file (.html). Every browser and most bookmark tools can export one.</p>
    </section>
    <section>
      <h3>How it's arranged</h3>
      <p>Each top folder in the file becomes a space, and the folders inside it become categories.</p>
    </section>
    <section>
      <h3>Bookmarks already in this browser</h3>
      <p>They don't need importing. Move a folder into <strong>Other Bookmarks › Workspace</strong> in your browser's bookmarks, and it becomes a space.</p>
    </section>
    <p><a href="https://github.com/joaotav/chickadee#importing">How to export your bookmarks</a></p>
    <div class="actions">
      <button onclick={() => dialog.close()}>Close</button>
      <button
        class="primary"
        onclick={() => {
          dialog.close();
          onimport();
        }}>Import bookmarks…</button
      >
    </div>
  </div>
</dialog>

<style>
  /* The same window as Keyboard shortcuts. */
  dialog {
    width: 460px;
    max-width: calc(100vw - 32px);
    max-height: calc(100vh - 32px);
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
    box-shadow: 0 12px 32px #0006;
    color: var(--fg);
    font-size: 15px;
    text-align: left;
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
  h3 {
    margin: 0 0 4px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
  }
  a {
    color: var(--accent-text);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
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
  .actions .primary {
    border-color: transparent;
    background: var(--accent-fill);
    color: var(--bg);
    font-weight: 600;
  }
  .actions .primary:hover {
    background: var(--accent-fill);
    color: var(--bg);
    filter: brightness(1.1);
  }
</style>
