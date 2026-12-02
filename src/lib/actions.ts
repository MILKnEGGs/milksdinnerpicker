// Actions shared by several screens, with undo toasts.

import { addVisit, today } from './data';
import { app, go, save, toast } from './store.svelte';
import type { Place } from './types';

const snap = (p: Place): Place => JSON.parse(JSON.stringify(p));

function restore(id: string, before: Place): void {
  const live = app.d.places.find((x) => x.id === id);
  if (live) Object.assign(live, before);
  save();
}

/** "We went!" / "We made it!": logs a visit for today (or another day). */
export function logVisit(p: Place, date = today(), note?: string): void {
  const before = snap(p);
  addVisit(p, date, note);
  save();
  const verb = p.kind === 'home' ? 'Made it' : 'Went';
  toast(`${verb} ${date === today() ? 'tonight' : 'on ' + date} ✓`, { label: 'Undo', run: () => restore(p.id, before) });
}

export function deletePlace(p: Place): void {
  const i = app.d.places.findIndex((x) => x.id === p.id);
  if (i < 0) return;
  const [removed] = app.d.places.splice(i, 1);
  save();
  go('library', true);
  toast(`Deleted “${p.name}”`, {
    label: 'Undo',
    run: () => {
      app.d.places.splice(i, 0, removed);
      save();
    },
  });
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
