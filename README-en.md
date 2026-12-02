# Better Paseo Patch

[简体中文](README.md)

## What it does

Better Paseo Patch manages patches for the official Better Paseo plugin. Open **Settings → Plugins → Better Paseo Patch** to check, apply, or roll back patches. Disabling the manager automatically rolls back its applied source patches from backup.

## Current features

- **LaTeX rendering** — Displays inline formulas, display formulas, and formulas in tables in completed replies on desktop, web, and mobile.
- **Reply footer spacing** — Adds space between the assistant's reply footer and the next user message on desktop and web. On iOS and Android, it adds space below the Better Paseo reply metadata footer. Paseo lays out its own Copy and Fork toolbar.
- **Enhanced Prompt Bubble** — Fixes missing images and attachment previews when Better Paseo's **Enhanced prompt bubble** setting is on. Paseo 0.18 manages attachment data in its own renderer, so the patch leaves user messages to Paseo's built-in bubble.

Prebuilt artifacts for all three patches target Better Paseo 1.8.0 (`e1c0c35e7293`). Other revisions can build locally when the patches match their source.

## Installation

Requires Paseo 0.18 or later, Node.js 22 or later, and the official Better Paseo plugin. Run the following on the machine hosting the Paseo daemon.

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch:better-paseo-patch
```

Enable **Plugin markdown for replies** in Better Paseo to use the spacing patch. To update an older spacing patch, check all patches, select the spacing patch, and apply your selection. To repair previews in enhanced bubbles, apply the **Enhanced Prompt Bubble** patch and turn on the corresponding Better Paseo setting.

### Using the LaTeX patch

When installed with the command above, the manager uses the formula renderer source from the same checkout. If you copy only the manager directory, place the Better Paseo Markdown Patch source next to it or install that plugin on the same host as a source dependency.

Keep **Plugin markdown for replies** enabled in the official Better Paseo plugin, then apply the **LaTeX rendering** patch in the manager.
