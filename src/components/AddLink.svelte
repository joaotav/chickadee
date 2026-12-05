<script lang="ts">
  import { refocus } from '@/lib/focus';
  import LinkForm from './LinkForm.svelte';

  let { onadd }: { onadd: (url: string, title: string) => void } = $props();

  let open = $state(false);
  let root: HTMLElement;

  // Focus in the form goes back to + Add bookmark.
  function close() {
    void refocus(root, () => root.querySelector('button'));
    open = false;
  }
</script>

<div bind:this={root}>
  {#if open}
    <LinkForm
      submit="Add"
      onsave={(url, title) => {
        onadd(url, title);
        close();
      }}
      oncancel={close}
    />
  {:else}
    <button class="add" onclick={() => (open = true)}>+ Add bookmark</button>
  {/if}
</div>

<style>
  .add {
    width: 100%;
    height: var(--row-height);
    padding: 0 8px;
    border-radius: 6px;
    color: var(--muted);
    text-align: left;
  }
  .add:hover {
    background: var(--row);
    color: var(--fg);
  }
</style>
