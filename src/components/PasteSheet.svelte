<script lang="ts">
  import { applyShare, decodeShare, KINDS, previewMerge, type Share } from '../lib/data';
  import { app, save, toast } from '../lib/store.svelte';
  import Sheet from './Sheet.svelte';

  let { onclose }: { onclose: () => void } = $props();

  let text = $state('');
  let share = $state<Share>();
  let status = $state<('new' | 'update' | 'same')[]>([]);
  let checked = $state<boolean[]>([]);
  let tried = $state(false);

  async function fromClipboard() {
    try {
      text = await navigator.clipboard.readText();
      await read();
    } catch {
      toast('Long-press the box and tap Paste.');
    }
  }

  async function read() {
    share = await decodeShare(text);
    tried = !!text.trim();
    if (share) {
      status = share.places.map((sp) => previewMerge(app.d, sp));
      checked = status.map((s) => s !== 'same');
    }
  }

  const counts = $derived({
    add: status.filter((s, i) => s === 'new' && checked[i]).length,
    upd: status.filter((s, i) => s === 'update' && checked[i]).length,
    same: status.filter((s) => s === 'same').length,
  });

  function apply() {
    if (!share) return;
    const r = applyShare(
      app.d,
      share.places.filter((_, i) => checked[i] && status[i] !== 'same'),
    );
    save();
    onclose();
    const bits = [r.added && `added ${r.added}`, r.updated && `updated ${r.updated}`].filter(Boolean).join(', ');
    toast(bits ? `${bits[0].toUpperCase()}${bits.slice(1)} ✓` : 'Nothing new. You’re all caught up 👍');
  }

  // Newest first in the list: new places, then updates, then ones that are the same.
  const order = $derived(share ? share.places.map((_, i) => i).sort((a, b) => ['new', 'update', 'same'].indexOf(status[a]) - ['new', 'update', 'same'].indexOf(status[b])) : []);
</script>

<Sheet {onclose} label="Paste a shared list" full>
  <div class="stack">
    <h2>📋 Paste a shared list</h2>
    {#if !share}
      <p class="muted small" style="margin:0">
        Got a list from someone's Dinner Picker? Copy their <strong>whole message</strong> and paste it here. New places get added, and the ones you
        already have get their details filled in.
      </p>
      <button class="btn primary block" onclick={fromClipboard}>📋 Paste from clipboard</button>
      <textarea class="input" rows="5" placeholder="…or paste here (the part starting with MDP:)" bind:value={text} oninput={read}></textarea>
      {#if tried && text.trim()}
        <p class="muted small">That doesn't have a Dinner Picker code in it. Make sure the part starting with <strong>MDP:</strong> got copied too.</p>
      {/if}
    {:else}
      <p style="margin:0">
        {share.places.length} place{share.places.length === 1 ? '' : 's'}
        {#if share.from}from <strong>{share.from}</strong>{/if}
      </p>
      <div>
        {#each order as i (i)}
          {@const sp = share.places[i]}
          <label class="result" class:faded={status[i] === 'same'}>
            <input type="checkbox" bind:checked={checked[i]} disabled={status[i] === 'same'} />
            <span style="flex:1">{KINDS[sp.k].emoji} {sp.n}</span>
            {#if status[i] === 'new'}<span class="badge-new">New</span>
            {:else if status[i] === 'update'}<span class="badge-upd">Update</span>
            {:else}<span class="muted small">Same</span>{/if}
          </label>
        {/each}
      </div>
      <div class="row">
        <button class="btn primary" style="flex:1" disabled={!counts.add && !counts.upd} onclick={apply}>
          {#if counts.add || counts.upd}
            {[counts.add && `Add ${counts.add}`, counts.upd && `update ${counts.upd}`].filter(Boolean).join(', ')}
          {:else}Nothing to add{/if}
        </button>
        <button class="btn ghost" onclick={() => ((share = undefined), (text = ''), (tried = false))}>Back</button>
      </div>
    {/if}
  </div>
</Sheet>
