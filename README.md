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

There is no prebuilt download yet, so you build the app yourself. It takes a few
minutes and three commands.

**You need:**

- A Mac running macOS 13 or later
- [Node.js](https://nodejs.org) 22.12 or later, which includes npm (check with `node --version`)
- [Git](https://git-scm.com)

**1. Download the code and build the app**

```bash
git clone https://github.com/triplehamburger/ravenwood-tome.git
cd ravenwood-tome
npm install
npm run dist
```

**2. Install it**

Open the `.dmg` file in the `dist` folder and drag **Ravenwood Tome** into
**Applications**:

```bash
open dist/*.dmg
```

**3. Launch it** from Applications and create your first wizard profile.

### If macOS blocks the app

The app is not signed with an Apple Developer ID or notarized, so macOS may refuse
to open it, especially if the `.dmg` came from another computer. Try to open it once,
then go to **System Settings → Privacy & Security** and click **Open Anyway**.

### Update

Quit the app, then run this in the project folder and install the new `.dmg` over the
old app. Your profiles are kept.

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
