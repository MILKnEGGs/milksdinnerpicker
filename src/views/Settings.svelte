<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import PasteSheet from '../components/PasteSheet.svelte';
  import ShareSheet from '../components/ShareSheet.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { addTag, backupJson, move, newData, normTag, parseBackup } from '../lib/data';
  import { fileStamp, shareFile } from '../lib/files';
  import { sortable } from '../lib/sortable';
  import { app, isStandalone, replaceData, save, toast, ui } from '../lib/store.svelte';
  import type { ThemeMode } from '../lib/types';

  let { offlineReady }: { offlineReady: boolean } = $props();

  let fileInput: HTMLInputElement;
  let newTag = $state('');
  let sharing = $state(false);
  let pasting = $state(false);

  const uses = (t: string) => app.d.places.filter((p) => p.tags.includes(t)).length;

  function setTheme(t: ThemeMode) {
    app.root.settings.theme = t;
    save();
  }

  function add(e: SubmitEvent) {
    e.preventDefault();
    addTag(app.d, newTag);
    newTag = '';
    save();
  }

  function rename(old: string) {
    const name = normTag(prompt('Rename this tag', old) ?? '');
    if (!name || name === old) return;
    const merging = app.d.tags.some((t) => t.name === name);
    if (merging && !confirm(`“${name}” already exists. Combine them?`)) return;
    for (const p of app.d.places) {
      if (!p.tags.includes(old)) continue;
      p.tags = [...new Set(p.tags.map((t) => (t === old ? name : t)))];
      p.updatedAt = Date.now();
    }
    const pref = app.d.prefs.tags[old];
    delete app.d.prefs.tags[old];
    if (pref) app.d.prefs.tags[name] = pref;
    if (merging) app.d.tags = app.d.tags.filter((t) => t.name !== old);
    else app.d.tags.find((t) => t.name === old)!.name = name;
    save();
  }

  function remove(t: string) {
    const n = uses(t);
    if (n && !confirm(`Remove “${t}”? It's on ${n} place${n === 1 ? '' : 's'}; they'll just lose this tag.`)) return;
    app.d.tags = app.d.tags.filter((x) => x.name !== t);
    for (const p of app.d.places) if (p.tags.includes(t)) p.tags = p.tags.filter((x) => x !== t);
    delete app.d.prefs.tags[t];
    save();
  }

  async function exportBackup() {
    const file = new File([backupJson($state.snapshot(app.root))], `dinnerpicker-backup-${fileStamp()}.json`, { type: 'application/json' });
    await shareFile(file, "Milk's Dinner Picker backup");
  }

  async function importBackup(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    try {
      const d = parseBackup(await file.text());
      const places = d.lists.reduce((n, l) => n + l.places.length, 0);
      const msg = `Replace EVERYTHING on this phone with this backup?\n\n${d.lists.length} list${d.lists.length === 1 ? '' : 's'}, ${places} places.\n\nWhat's here now will be gone. (To just add places, use “Paste a shared list” instead.)`;
      if (!confirm(msg)) return;
      await replaceData(d);
      toast('Backup restored ✓');
    } catch (err) {
      alert((err as Error).message);
    }
  }

  async function eraseAll() {
    const typed = prompt("Erase EVERYTHING on this device: every list, with all places, tags and history? This can't be undone.\n\nType ERASE to confirm.");
    if (typed?.trim().toUpperCase() !== 'ERASE') return;
    const fresh = newData();
    fresh.settings = { ...$state.snapshot(app.root.settings) };
    await replaceData(fresh);
    toast('Everything erased. Fresh start! 🍽️');
  }
</script>

<TopBar title="Settings" />

<main class="page stack" style="gap:16px">
  <section class="card stack">
    <h3>📋 Lists</h3>
    <button class="list-pick" style="padding:0" onclick={() => (ui.lists = true)}>
      <span class="list-emoji">{app.d.emoji}</span>
      <span class="place-text">
        <span class="place-name">{app.d.name}</span>
        <span class="muted small">Using now · {app.root.lists.length} list{app.root.lists.length === 1 ? '' : 's'} in all</span>
      </span>
      <span class="link-btn">Change</span>
    </button>
    <p class="muted small" style="margin:0">Switch, rename or add lists. Tags, picker and sharing below are for <strong>{app.d.name}</strong>.</p>
  </section>

  <section class="card stack">
    <h3>🏷️ Tags</h3>
    <p class="muted small" style="margin:0">Tap a tag to rename it. Drag to reorder; the picker shows them in this order.</p>
    <div use:sortable={{ onmove: (a, b) => (move(app.d.tags, a, b), save()) }}>
      {#each app.d.tags as t (t.name)}
        <div data-sort class="tag-row">
          <button class="tag-name" onclick={() => rename(t.name)}>{t.name} <span class="muted small">{uses(t.name) || ''}</span></button>
          <button class="remove-btn" aria-label="Remove {t.name}" onclick={() => remove(t.name)}><Icon name="x" size={18} /></button>
          <span class="handle" data-handle aria-label="Drag to reorder"><Icon name="grip" /></span>
        </div>
      {/each}
    </div>
    <form class="row" style="flex-wrap:nowrap" onsubmit={add}>
      <input class="input" bind:value={newTag} placeholder="Add a tag" />
      <button class="btn primary" disabled={!newTag.trim()}>Add</button>
    </form>
  </section>

  <section class="card stack">
    <h3>🎲 Picker for {app.d.name}</h3>
    <label class="field">
      <span>Skip what we had in the last…</span>
      <select class="input" bind:value={app.d.recentDays} onchange={save}>
        <option value={0}>Don't skip anything</option>
        {#each [1, 2, 3, 5, 7, 10, 14] as n (n)}<option value={n}>{n} day{n === 1 ? '' : 's'}</option>{/each}
      </select>
    </label>
    <p class="muted small" style="margin:0">
      If nothing else fits, they come back. A place can also have its own longer break (“Don't pick again for…”). Favorites you haven't had in a while
      come up more often.
    </p>
  </section>

  <section class="card stack">
    <h3>💌 Share with each other</h3>
    <p class="muted small" style="margin:0">
      Send <strong>{app.d.name}</strong> to another phone. It adds places it doesn't have and fills in or updates details on the ones it does. Nothing gets deleted.
    </p>
    <label class="field">
      <span>Your name on shares</span>
      <input class="input" bind:value={app.root.settings.name} oninput={save} placeholder="Optional" />
    </label>
    <div class="row">
      <button class="btn primary" disabled={!app.d.places.length} onclick={() => (sharing = true)}><Icon name="share" /> Share {app.d.name}</button>
      <button class="btn" onclick={() => (pasting = true)}><Icon name="paste" /> Paste a shared list</button>
    </div>
  </section>

  <section class="card stack">
    <h3>🎨 Look</h3>
    <div class="seg">
      <button class:on={app.root.settings.theme === 'light'} onclick={() => setTheme('light')}>☀️ Tablecloth</button>
      <button class:on={app.root.settings.theme === 'dark'} onclick={() => setTheme('dark')}>🕯️ Candlelight</button>
      <button class:on={app.root.settings.theme === 'auto'} onclick={() => setTheme('auto')}>Match device</button>
    </div>
  </section>

  <section class="card stack">
    <h3>💾 Full backup (replaces everything)</h3>
    <p class="muted small" style="margin:0">
      Everything is saved only on this device. Export a backup to keep a copy or move to a new phone. <strong>Importing a backup replaces everything</strong>
      on that phone: every list, with places, tags, history and picker choices. To just add places, use <em>Paste a shared list</em> above.
    </p>
    <div class="row">
      <button class="btn primary" onclick={exportBackup}>⬆️ Export backup</button>
      <button class="btn" onclick={() => fileInput.click()}>⬇️ Import backup</button>
      <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={importBackup} />
    </div>
  </section>

  <section class="card stack">
    <h3>📲 Install on your phone</h3>
    <p class="muted small" style="margin:0">
      {#if isStandalone}
        ✓ You're using the installed app{offlineReady ? ' and it works offline' : ''}.
      {:else}
        Add the app to your Home Screen so it opens like an app and works with no signal.
      {/if}
    </p>
    <a class="btn" href="#/install">How to install</a>
  </section>

  <section class="card stack">
    <h3>Danger zone</h3>
    <button class="btn danger" onclick={eraseAll}>Erase everything on this device</button>
  </section>

  <p class="muted small center">Milk's Dinner Picker v{__APP_VERSION__} · made with 🍝</p>
</main>

{#if sharing}<ShareSheet onclose={() => (sharing = false)} />{/if}
{#if pasting}<PasteSheet onclose={() => (pasting = false)} />{/if}
