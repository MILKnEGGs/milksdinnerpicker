// Actions shared by several screens, with undo toasts.

import { addVisit, applyShare, findSame, sharePlace, today } from './data';
import { app, go, save, toast } from './store.svelte';
import type { List, Place } from './types';

const snap = (p: Place): Place => JSON.parse(JSON.stringify(p));

function restore(list: List, id: string, before: Place): void {
  const live = list.places.find((x) => x.id === id);
  if (live) Object.assign(live, before);
  save();
}

/** "We went!" / "We made it!": logs a visit for today (or another day). */
export function logVisit(p: Place, date = today(), note?: string): void {
  const before = snap(p);
  const list = app.d;
  addVisit(p, date, note);
  save();
  const verb = p.kind === 'home' ? 'Made it' : 'Went';
  toast(`${verb} ${date === today() ? 'tonight' : 'on ' + date} ✓`, { label: 'Undo', run: () => restore(list, p.id, before) });
}

export function deletePlace(p: Place): void {
  // Undo puts it back in this list, even if you've switched lists since.
  const list = app.d;
  const i = list.places.findIndex((x) => x.id === p.id);
  if (i < 0) return;
  const [removed] = list.places.splice(i, 1);
  save();
  go('library', true);
  toast(`Deleted “${p.name}”`, {
    label: 'Undo',
    run: () => {
      list.places.splice(i, 0, removed);
      save();
    },
  });
}

/**
 * Copies a place into another list, with its details and visits. If that list already has it
 * (same kind and name), the details are merged instead, like pasting a share. With move, it then
 * leaves this list.
 */
export function copyToList(p: Place, to: List, move = false): void {
  const had = !!findSame(to, { k: p.kind, n: p.name });
  applyShare(to, [sharePlace(p)]);
  const from = app.d;
  if (move) {
    from.places = from.places.filter((x) => x.id !== p.id);
    go('library', true);
  }
  save();
  const what = had ? `Updated “${p.name}” in` : move ? `Moved “${p.name}” to` : `Copied “${p.name}” to`;
  toast(`${what} ${to.emoji} ${to.name} ✓`);
}

/** Writes text to the clipboard, falling back to a hidden textarea for older browsers. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
