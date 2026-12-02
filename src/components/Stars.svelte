<script lang="ts">
  // Whole-star rating. Tap the current rating again to clear it.
  let { value, onchange, label = 'Rating' }: { value?: number; onchange: (v: number | undefined) => void; label?: string } = $props();
</script>

<div class="stars" role="group" aria-label={label}>
  {#each [1, 2, 3, 4, 5] as n (n)}
    <button type="button" class:on={(value ?? 0) >= n} aria-label="{n} star{n === 1 ? '' : 's'}" aria-pressed={value === n} onclick={() => onchange(value === n ? undefined : n)}>★</button>
  {/each}
</div>
