# Milk's Dinner Picker

Can't decide what's for dinner? Keep your restaurants and home meals in one list, tag them, and let the picker help.

- **Pick**: eat out, cook at home, or either. Slide from **somewhere new** to **a familiar favorite**. Tap tags once for
  *want*, twice for *avoid*. More options: price, dine-in/takeout/delivery, and time to cook. Three ways to pick:
  **Show 3** (the default, redraw any you don't like), **Surprise me** (one random pick, redraw it), and **This or that**
  (up to six ideas, two at a time, until there's a winner). Redraw is unlimited: make your own rules.
- **Lists**: as many as you like, named whatever you want (Home, Monday lunch, Date night). Each has its own places, tags,
  history, picker choices and "skip recent" days. Tap the list name under the title to switch, add, rename or delete.
  A list with only restaurants (or only home meals) skips the Out/Home question. Copy or move a place to another list.
- **Smart odds**: never-again places are never picked, and places closed today are skipped. What you had in the last few
  days is skipped (Settings), unless nothing else fits. Each place can have its own "don't pick again for X days".
  Favorites and higher ratings come up more often, and so do places you haven't had in a while.
- **Places**: name, tags, rating, ❤️ favorite, 🚫 never again, notes, and "been before" (with or without a date). For
  restaurants: price, dine-in/takeout/delivery, address, and closed days. For home meals: how much work it is.
- **Maps**: the Maps button opens Apple Maps with the address (or searches the name).
- **History**: every dinner you logged, by month, with the last 30 days at a glance.
- **Share with each other**: copy a message with an `MDP:` code for the list you're in (everything, restaurants only, or
  home only). The other phone pastes it into the list it chooses (one with the same name is picked for you) to add places it doesn't have and fill in or update details on the ones it does. It never deletes
  anything. Newer edits win, tags and visits add up, and the same night logged on both phones counts once. Copy/paste only,
  because on iPhone a link would open Safari instead of the installed app.
- **Full backup** (Settings only): a JSON file with every list that *replaces* everything on the other device.

Everything stays on the device (IndexedDB). It works offline once opened and installs to the Home Screen.

## Develop

```
npm.cmd install
npm.cmd run dev      # http://localhost:5173
npm.cmd test         # picker, merge, share code and backup tests
npm.cmd run build    # svelte-check + production build into dist/
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`
(one-time setup: repo Settings → Pages → Source: "GitHub Actions").
