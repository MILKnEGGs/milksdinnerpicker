<script lang="ts">
  import { LIST_EMOJI, move, newList } from '../lib/data';
  import { sortable } from '../lib/sortable';
  import { app, save, switchList, toast } from '../lib/store.svelte';
  import type { List } from '../lib/types';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  // Your lists ("Home", "Work lunch"…): switch, add, rename, delete, reorder.
  let { onclose }: { onclose: () => void } = $props();

  /** The list being edited, or 'new'. */
  let editing = $state<List | 'new'>();
  let name = $state('');
  let emoji = $state('🍽️');
  let nameInput = $state<HTMLInputElement>();

  function edit(l: List | 'new') {
    editing = l;
    name = l === 'new' ? '' : l.name;
    emoji = l === 'new' ? LIST_EMOJI[app.root.lists.length % LIST_EMOJI.length] : l.emoji;
    setTimeout(() => nameInput?.focus(), 50);
  }

  function pick(l: List) {
    switchList(l.id);
    onclose();
  }

  function done(e: SubmitEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (editing === 'new') {
      const l = newList(n, emoji);
      app.root.lists.push(l);
      switchList(l.id);
      onclose();
      toast(`${emoji} ${n} is ready. Add some places!`);
    } else if (editing) {
      editing.name = n;
      editing.emoji = emoji;
      editing = undefined;
    }
    save();
  }

  function remove(l: List) {
    const n = l.places.length;
    const what = n ? `its ${n} place${n === 1 ? '' : 's'} and their history` : 'it';
    if (!confirm(`Delete “${l.name}” and ${what}? This can't be undone.`)) return;
    app.root.lists = app.root.lists.filter((x) => x.id !== l.id);
    if (app.root.current === l.id) app.root.current = app.root.lists[0].id;
    editing = undefined;
    save();
    toast(`Deleted ${l.name}`);
  }

  const count = (l: List) => `${l.places.length} place${l.places.length === 1 ? '' : 's'}`;
</script>

<Sheet {onclose} label="Your lists">
  <div class="stack">
    {#if editing}
      <h2>{editing === 'new' ? 'New list' : 'Edit list'}</h2>
      <form class="stack" onsubmit={done}>
        <label class="field">
          <span>Name</span>
          <input class="input" bind:this={nameInput} bind:value={name} maxlength="40" placeholder="Home, Date night, Work lunch…" />
        </label>
        <div class="field">
          <span>Emoji</span>
          <div class="emoji-grid">
            {#each LIST_EMOJI as e (e)}
              <button type="button" class:on={emoji === e} aria-label={e} onclick={() => (emoji = e)}>{e}</button>
            {/each}
          </div>
        </div>
        <div class="row">
          <button class="btn primary" style="flex:1" disabled={!name.trim()}>{editing === 'new' ? 'Create list' : 'Save'}</button>
          <button type="button" class="btn ghost" onclick={() => (editing = undefined)}>Back</button>
        </div>
      </form>
      {#if editing !== 'new' && app.root.lists.length > 1}
        {@const l = editing}
        <button class="btn danger block" onclick={() => remove(l)}><Icon name="trash" /> Delete this list</button>
      {/if}
    {:else}
      <h2>Your lists</h2>
      <p class="muted small" style="margin:0">
        Each list has its own places, tags and history. Make one for home, one for lunch at work, one for date night…
      </p>
      <div use:sortable={{ onmove: (a, b) => (move(app.root.lists, a, b), save()) }}>
        {#each app.root.lists as l (l.id)}
          <div data-sort class="list-row" class:current={l.id === app.d.id}>
            <button class="list-pick" onclick={() => pick(l)}>
              <span class="list-emoji">{l.emoji}</span>
              <span class="place-text">
                <span class="place-name">{l.name}</span>
                <span class="muted small">{l.id === app.d.id ? '✓ Using now · ' : ''}{count(l)}</span>
              </span>
            </button>
            <button class="remove-btn" aria-label="Edit {l.name}" onclick={() => edit(l)}><Icon name="pencil" size={18} /></button>
            {#if app.root.lists.length > 1}<span class="handle" data-handle aria-label="Drag to reorder"><Icon name="grip" /></span>{/if}
          </div>
        {/each}
      </div>
      <button class="btn block" onclick={() => edit('new')}><Icon name="plus" /> New list</button>
    {/if}
  </div>
</Sheet>
