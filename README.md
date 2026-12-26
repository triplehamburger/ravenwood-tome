# Spiral Tracker — Desktop

An unofficial **Wizard101 quest tracker** desktop app for macOS, inspired by
[spiraltracker.com](https://spiraltracker.com). Track every main quest line,
world by world, and pick up where you left off.

> Unofficial fan app, not affiliated with or endorsed by KingsIsle Entertainment.
> Wizard101 and its names, images and text belong to KingsIsle Entertainment, Inc.
> Quest data sourced from spiraltracker.com (community-maintained), retrieved via
> the Wayback Machine on 2026-12-11. Some game data originally from Wizard404.

## Features

- **25 worlds** in story order across Arcs I–V, including side worlds
  (Aquila, Grizzleheim, Wintertusk, Wysteria, Catacombs)
- **2,389 quests** with area groupings, step badges (Boss, Elite, MOB, D&C,
  Collect, Puzzle, …), XP/gold rewards, and instance flags
- Search quests by name, area or world (⌘F) and jump straight to one
- Collapse arcs in the sidebar; world name and progress stay pinned while scrolling
- Tick quests off as you play — progress saves instantly per wizard profile
- Overall progress ring: % complete, quests done, worlds started/finished
- Multiple wizard profiles (create / rename / delete), stored locally
- Dark theme matching the site's look; fully offline after install

## Run from source

```bash
npm install
npm start        # launches the app
npm test         # data-integrity smoke tests
```

## Build a .app / .dmg

```bash
npm run dist     # produces dist/*.dmg and dist/*.zip (unsigned)
```

Without a Developer ID certificate the build is unsigned; macOS may require
right-click → Open on first launch. The app is not notarized.

## Architecture

- **Electron** shell (`main.js`) with a sandboxed, context-isolated renderer
  (`preload.js` + `renderer/`)
- Quest data ships as static JSON: `data/worlds.json` (index) and
  `data/worlds/<slug>.json` (per-world quest trees)
- Wizard profiles are plain JSON files under the app's `userData` directory

## Data notes

- The source site repeats a few quest numbers with different entries
  (e.g. Khrysalis); only the first occurrence per id is kept.
- Area zones can reappear later in a quest line (multi-area quests); the UI
  emits each area heading once and totals it up front.

## License

The source code is MIT licensed (see `LICENSE`). That license does not cover the
third-party content in this repo: the Wizard101 school icons in
`renderer/assets/schools/` belong to KingsIsle Entertainment, and the quest data in
`data/` was compiled by spiraltracker.com.
