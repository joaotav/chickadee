<script lang="ts">
  import { dragHandle } from 'svelte-dnd-action';

  let { label }: { label: string } = $props();
</script>

<!-- svelte-dnd-action makes it a button that takes focus, and starts a drag with Space. It has
     nothing inside: where it's used, it only shows as a focus outline around a row or header. -->
<span class="grip" aria-label={label} use:dragHandle></span>

<style>
  .grip {
    display: block;
    width: 16px;
    height: 16px;
    border-radius: 4px;
    touch-action: none;
  }
</style>
