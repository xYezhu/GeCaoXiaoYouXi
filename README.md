# Grass Squad

A lightweight web game scaffold for a squad-upgrade survival game.

## Quick start

```powershell
npm start
```

Then open:

```text
http://localhost:5173
```

No external packages are required. The preview server uses Node.js built-in modules only.

To run the game by opening `index.html` directly from the filesystem, rebuild the standalone script after source changes:

```powershell
npm run build:standalone
```

## Project layout

```text
.
|-- index.html
|-- package.json
|-- src/
|   |-- main.js
|   |-- styles.css
|   `-- game/
|       |-- game.js
|       |-- input.js
|       `-- settings.js
|-- public/
|   `-- assets/
|       |-- audio/
|       |-- fonts/
|       |-- maps/
|       |-- sprites/
|       |-- textures/
|       `-- ui/
|-- assets/
|   `-- source/
|       |-- audio/
|       |-- concepts/
|       |-- sprites/
|       `-- ui/
|-- docs/
|   `-- assets.md
`-- tools/
    |-- check-syntax.mjs
    `-- dev-server.mjs
```

## Asset folders

- `public/assets/` stores optimized files that the game can load at runtime.
- `assets/source/` stores editable source material such as layered art, raw audio, and concepts.

Keep large raw files out of Git if they become too heavy. Add a shared storage note in `docs/assets.md` when that happens.

## Scripts

- `npm start` starts the local preview server.
- `npm run build:standalone` bundles the module source for direct `index.html` use.
- `npm run check` checks JavaScript syntax.
