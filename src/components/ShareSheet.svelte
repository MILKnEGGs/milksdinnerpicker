<script lang="ts">
  import { copyText } from '../lib/actions';
  import { KINDS, sharePlace, shareText, type Share } from '../lib/data';
  import { app, save, toast } from '../lib/store.svelte';
  import type { Kind } from '../lib/types';
  import Sheet from './Sheet.svelte';

  // Share your library (or part of it) as readable text plus an MDP: code. The other phone pastes it
  // to add places it doesn't have and update the ones it does.
  let { onclose }: { onclose: () => void } = $props();

  let which = $state<Kind | 'all'>('all');
  let withVisits = $state(true);
  let choosing = $state(false);
  let skip = $state<string[]>([]);

  const inKind = $derived(app.d.places.filter((p) => which === 'all' || p.kind === which).sort((a, b) => a.name.localeCompare(b.name)));
  const chosen = $derived(inKind.filter((p) => !skip.includes(p.id)));

  const share = $derived<Share>({
    v: 1,
    from: app.root.settings.name.trim() || undefined,
    list: app.d.name,
    places: chosen.map((p) => {
      const sp = sharePlace(p);
      // Without visits, still say you've been there.
      return withVisits ? sp : { ...sp, v: undefined };
    }),
  });

  let message = $state('');
  $effect(() => {
    const s = share;
    let stale = false;
    shareText(s).then((m) => !stale && (message = m));
    return () => (stale = true);
  });

  async function copy() {
    if (await copyText(message)) {
      toast('Copied ✓ Paste it into a text');
      onclose();
    } else toast("Couldn't copy. Long-press the text and copy it.");
  }

  async function send() {
    try {
      await navigator.share({ text: message });
      onclose();
    } catch (err) {
      if ((err as DOMException).name !== 'AbortError') copy();
    }
  }
</script>

<Sheet {onclose} label="Share your list" full>
  <div class="stack">
    <h2>💌 Share {app.d.emoji} {app.d.name}</h2>
    <p class="muted small" style="margin:0">
      The other phone adds the places it doesn't have and fills in or updates details on the ones it does. Nothing gets deleted there.
    </p>
    <div class="seg">
      <button class:on={which === 'all'} onclick={() => (which = 'all')}>Everything</button>
      {#each ['out', 'home'] as const as k (k)}
        <button class:on={which === k} onclick={() => (which = k)}>{KINDS[k].emoji} {KINDS[k].plural}</button>
      {/each}
    </div>
    <label class="toggle">
      <input type="checkbox" bind:checked={withVisits} />
      <span>Include visit dates and notes<span class="muted small">So “last time” stays in sync on both phones.</span></span>
    </label>
    <button class="link-btn" onclick={() => (choosing = !choosing)}>
      {chosen.length} of {inKind.length} place{inKind.length === 1 ? '' : 's'} · {choosing ? 'Done choosing' : 'Choose which'}
    </button>
    {#if choosing}
      <div>
        {#each inKind as p (p.id)}
          <label class="result">
            <input
              type="checkbox"
              checked={!skip.includes(p.id)}
              onchange={(e) => (skip = e.currentTarget.checked ? skip.filter((x) => x !== p.id) : [...skip, p.id])}
            />
            <span>{KINDS[p.kind].emoji} {p.name}</span>
          </label>
        {/each}
      </div>
    {/if}
    <label class="field">
      <span>Your name on it</span>
      <input class="input" bind:value={app.root.settings.name} oninput={save} placeholder="Optional" />
    </label>
    <pre class="share-preview">{message}</pre>
    <div class="row">
      <button class="btn primary" style="flex:1" disabled={!chosen.length || !message} onclick={copy}>📋 Copy message</button>
      {#if 'share' in navigator}<button class="btn" disabled={!chosen.length || !message} onclick={send}>Share…</button>{/if}
    </div>
    <p class="muted small" style="margin:0">They copy the whole message and tap <strong>Paste a shared list</strong> in their Dinner Picker.</p>
  </div>
</Sheet>
