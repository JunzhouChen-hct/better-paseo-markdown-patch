# Better Paseo Patch

[简体中文](README.md)

## What it does

Better Paseo Patch manages patches for the official Better Paseo plugin. Open **Settings → Plugins → Better Paseo Patch** to check, apply, or roll back patches. Disabling the manager automatically rolls back its applied source patches from backup.

## Current features

- **LaTeX rendering** — Displays inline formulas, display formulas, and formulas in tables in completed replies on desktop, web, and mobile.
- **Reply footer spacing** — Adds space between the assistant's reply footer and the next user message on desktop and web.
- **Enhanced Prompt Bubble** — Provides adaptive message bubbles, token details, and native image previews on desktop and web. The manager can enable or disable this separately installed plugin.

The LaTeX and spacing patches target Better Paseo 1.8.0 (`e1c0c35e7293`).

## Installation

Requires Paseo 0.18 or later, Node.js 22 or later, and the official Better Paseo plugin. Run the following on the machine hosting the Paseo daemon.

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch:better-paseo-patch
```

### LaTeX patch dependency

To use the LaTeX patch, install its source dependency. You can disable the dependency plugin after installation. The patch manager will continue to use its source files.

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch
paseo plugin disable better-paseo-markdown-patch
```

Keep **Plugin markdown for replies** enabled in the official Better Paseo plugin, then apply the **LaTeX rendering** patch in the manager.
