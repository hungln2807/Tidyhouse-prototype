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
