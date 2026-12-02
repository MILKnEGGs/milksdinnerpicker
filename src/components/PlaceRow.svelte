<script lang="ts">
  import { ago, isNew, KINDS, lastVisit, price$ } from '../lib/data';
  import type { Place } from '../lib/types';

  let { place, hits = [] }: { place: Place; hits?: string[] } = $props();
  const last = $derived(lastVisit(place));
</script>

<a class="place-row" class:never={place.neverAgain} href="#/p/{place.id}" data-kind={place.kind}>
  <span class="kind-badge" aria-hidden="true">{KINDS[place.kind].emoji}</span>
  <span class="place-text">
    <span class="place-name">{place.favorite ? '❤️ ' : ''}{place.name}</span>
    <span class="place-meta">
      {#if place.neverAgain}<span>🚫 Never again</span>
      {:else if isNew(place)}<span class="fresh">🆕 {place.kind === 'home' ? 'Haven’t made it' : 'Haven’t been'}</span>
      {:else if last}<span>{ago(last)}{place.visits.length > 1 ? ` · ${place.visits.length}×` : ''}</span>
      {:else}<span>Been before</span>{/if}
      {#if place.rating}<span class="mini-stars" aria-label="{place.rating} stars">{'★'.repeat(place.rating)}</span>{/if}
      {#if place.price}<span>{price$(place.price)}</span>{/if}
    </span>
    {#if place.tags.length}
      <span class="place-meta">
        {#each place.tags.slice(0, 4) as t (t)}<span class="tag" class:hit={hits.includes(t)}>{t}</span>{/each}
        {#if place.tags.length > 4}<span class="small">+{place.tags.length - 4}</span>{/if}
      </span>
    {/if}
  </span>
</a>
