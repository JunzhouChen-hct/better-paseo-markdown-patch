# Better Paseo Patch

[简体中文](README-zh.md)

Manage source patches for the official Better Paseo installation. The LaTeX patch typesets inline, display, and table-cell formulas in completed replies on desktop, web, iOS, and Android.

## Install

Requires Paseo 0.18 or later, official Better Paseo, and Node.js 22 or later on the daemon host. From a source checkout on that host:

```sh
npm ci --ignore-scripts
npm run typecheck
paseo plugin install "$PWD"
```

Open **Settings → Plugins → Better Paseo Patch** to see the installed Better Paseo version, compatible versions, and patch status. Use the check-all button to inspect every patch again. Apply and restore actions show progress and their result. Keep Better Paseo's **Plugin markdown for replies** setting enabled for LaTeX.

The LaTeX patch reuses the installed Better Paseo Markdown Patch renderer source. Run `npm run prepare:math` in that source directory before applying the patch.

Use Restore to undo a single patch. Disabling Better Paseo Patch restores the original files from its backup and reloads Better Paseo if it is enabled. If Better Paseo was replaced or the files contain other edits, the manager keeps the backup. After re-enabling the manager, use Apply to select the patches again. Use Check All to see the current status.

## Command line

```sh
npm run patch:better-paseo -- status
npm run patch:better-paseo -- apply latex
npm run patch:better-paseo -- restore latex
```

The patch command builds the selected source patches from their official Git revision, backs up the installed files, and reloads Better Paseo. Add another entry to the [patch catalog](patches/catalog.json) with its source diff and compatible revision.

The connected daemon renders the formulas with MathJax. The renderer source includes its implementation and notices.
