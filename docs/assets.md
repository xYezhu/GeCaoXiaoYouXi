# Asset Guide

Use this document to record where game assets come from, who owns them, and how they should be exported.

## Runtime assets

Runtime-ready files belong in `public/assets/`.

- `audio/`: compressed music and sound effects.
- `fonts/`: web fonts used by the game interface.
- `maps/`: tile maps, spawn layouts, and level data.
- `sprites/`: optimized character and monster sheets.
- `textures/`: reusable ground, effect, and environment textures.
- `ui/`: icons, buttons, panels, and interface images.

## Source assets

Editable source files belong in `assets/source/`.

- `audio/`: raw recordings, project files, and mixes.
- `concepts/`: sketches, references, and visual direction.
- `sprites/`: layered art and animation source files.
- `ui/`: editable interface art.

## Naming

Prefer lower-case names with hyphens:

```text
soldier-basic-idle.png
monster-red-run.png
coin-pickup-01.wav
```

## Git notes

Keep optimized runtime assets in Git when the files are small. Store very large source files outside Git and document their location here.
