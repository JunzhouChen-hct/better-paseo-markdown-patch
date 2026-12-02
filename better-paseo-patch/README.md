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

Open **Settings → Plugins → Better Paseo Patch** to see the installed Better Paseo version above the list. Expand each patch to see its compatible version. Select the patches you want to apply or restore, then use the button above the list to run the changes together and see each result. Use the check-all button to inspect every patch again. Keep Better Paseo's **Plugin markdown for replies** setting enabled for LaTeX.

The LaTeX patch uses the formula renderer source from the same checkout, an installed Better Paseo Markdown Patch plugin on the same host, or a sibling source directory. The manager prepares any missing formula assets in its build directory. The spacing patch also uses Better Paseo's **Plugin markdown for replies** setting and adds space below the reply metadata footer on mobile. To update an older spacing patch, check all patches, select the spacing patch, and apply your selection. The **Enhanced Prompt Bubble** patch preserves attachment previews by leaving user messages to Paseo's built-in bubble on Paseo 0.18.

Disabling Better Paseo Patch restores the original files from its backup and reloads Better Paseo if it is enabled. If Better Paseo was replaced or the files contain other edits, the manager keeps the backup. After re-enabling the manager, select and apply the patches again as needed. Use Check All to see the current status.

## Command line

```sh
npm run patch:better-paseo -- status
npm run patch:better-paseo -- apply latex
npm run patch:better-paseo -- restore latex
```

Apply and restore reuse compressed artifacts that match the official commit and the selected patch combination. When no matching artifact exists, the manager builds against the installed source and caches the result compressed. To generate release artifacts in `prebuilt/`, pass a Git repository containing the official commit.

```sh
npm run patch:better-paseo -- prebuild /path/to/better-paseo-checkout
```

The patch command builds the selected source patches from their official Git revision, backs up the installed files, and reloads Better Paseo. Add another entry to the [patch catalog](patches/catalog.json) with its source diff and compatible revision.

The connected daemon renders the formulas with MathJax. The renderer source includes its implementation and notices.
