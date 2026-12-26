# Tidy House

A Phaser 4 game prototype.

A Phaser 4 + TypeScript prototype. Play it at https://hungln2807.github.io/Tidyhouse-prototype/demo/ · docs and Game Design Document at https://hungln2807.github.io/Tidyhouse-prototype/docs/.

## Run

```bash
npm install
npm run dev      # http://localhost:8080
npm run build
```

## Releases

The live site is built locally and pushed to the `gh-pages` branch. There is no CI deploy.

```bash
npm run release:latest                  # after pushing main: update https://hungln2807.github.io/Tidyhouse-prototype/
npm version minor && npm run release    # publish a frozen copy at /Tidyhouse-prototype/vX.Y.0/
```

The landing page lists every version. See `docs/guide/deployment.md` for details.

## Pictures and letters

The room and the things in `public/assets/` were made for this prototype with an image model, in the look of the game it follows;
none is taken from that game. `tools/level/cut_sheets.py` cuts things out of a sheet on a flat magenta ground,
`tools/level/place_level.py <this folder> <level id> <preview.jpg>` writes which things lie on which into a level and draws a preview (both need Pillow).
Letters: Fredoka, SIL Open Font License (`public/assets/fonts/OFL.txt`).
