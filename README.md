# Ravenwood Tome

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
- Dark theme; works fully offline once installed

## Installation

You need a Mac running macOS 13 or later.

### Download (Apple silicon Macs)

1. Download **[Ravenwood-Tome-arm64.dmg](https://github.com/triplehamburger/ravenwood-tome/releases/latest/download/Ravenwood-Tome-arm64.dmg)**
   ([all releases](https://github.com/triplehamburger/ravenwood-tome/releases)).
2. Open it and drag **Ravenwood Tome** into **Applications**.
3. Open the app. macOS will block it the first time; see
   [If macOS blocks the app](#if-macos-blocks-the-app).

This download is for Macs with an M-series chip. On an Intel Mac, build from source.

### Build from source

You need [Node.js](https://nodejs.org) 22.12 or later, which includes npm, and
[Git](https://git-scm.com).

```bash
git clone https://github.com/triplehamburger/ravenwood-tome.git
cd ravenwood-tome
npm install
npm run dist
open dist/*.dmg
```

Then drag **Ravenwood Tome** into **Applications**.

### If macOS blocks the app

The app is not signed with an Apple Developer ID or notarized, so macOS
blocks downloaded copies. Try to open it once, then go to **System Settings → Privacy & Security** and click **Open Anyway**.

### Update

Quit the app, then download the latest `.dmg` and install it over the old app. Your
profiles are kept. If you built from source, get the new version with:

```bash
git pull
npm install
rm -rf dist
npm run dist
```

### Uninstall

Delete **Ravenwood Tome** from Applications. To delete your saved progress as well,
remove `~/Library/Application Support/ravenwood-tome`.

## Your data

Wizard profiles are plain JSON files in
`~/Library/Application Support/ravenwood-tome/profiles`. They stay on your Mac. Copy
that folder to back up your progress or move it to another Mac.

## Development

```bash
npm install
npm start        # run the app without building it
npm test         # check the quest data, search and profile format
npm run dist     # build dist/*.dmg and dist/*.zip for this Mac's processor
```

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
