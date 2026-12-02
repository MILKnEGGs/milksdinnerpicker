<script lang="ts">
  import { logVisit } from '../lib/actions';
  import { today } from '../lib/data';
  import { save } from '../lib/store.svelte';
  import type { Place } from '../lib/types';
  import Sheet from './Sheet.svelte';
  import Stars from './Stars.svelte';

  // Log a visit (or a time you made it): which day, a note, and your overall rating.
  let { onclose, place }: { onclose: () => void; place: Place } = $props();

  let date = $state(today());
  let note = $state('');

  function rate(v: number | undefined) {
    place.rating = v;
    place.updatedAt = Date.now();
    save();
  }

  function done(e: SubmitEvent) {
    e.preventDefault();
    if (!date) return;
    logVisit(place, date, note);
    onclose();
  }
</script>

<Sheet {onclose} label="Log a visit">
  <form class="stack" onsubmit={done}>
    <h2>{place.kind === 'home' ? 'We made' : 'We went to'} {place.name}</h2>
    <label class="field">
      <span>When</span>
      <input class="input" type="date" bind:value={date} max={today()} />
    </label>
    <label class="field">
      <span>Note (optional)</span>
      <input class="input" bind:value={note} placeholder={place.kind === 'home' ? 'Double the garlic next time' : 'Get the spicy one next time'} />
    </label>
    <div class="stack" style="gap:4px">
      <strong class="small">How is it overall?</strong>
      <Stars value={place.rating} onchange={rate} />
    </div>
    <button class="btn primary block" disabled={!date}>Save</button>
  </form>
</Sheet>
