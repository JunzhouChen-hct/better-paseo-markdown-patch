# Better Paseo Patch

[简体中文](README.md)

Better Paseo Patch applies three changes to the official Better Paseo plugin in one bundle.

- **LaTeX rendering** displays inline, display, and table-cell formulas in completed replies.
- **Reply footer spacing** adds space between the reply footer and the next user message.
- **Enhanced prompt bubble** preserves Paseo's built-in image and attachment previews.

Bundles use the corresponding Better Paseo version number. This release includes **1.8.0** (`e1c0c35`) and **1.8.1** (`f0b9e27`). Starting with 1.8.0, the published catalog keeps the five most recent supported versions, with one bundle per version.

## Install and use

On the Paseo daemon host, use Paseo 0.18 or later, Node.js 22 or later, and the official Better Paseo plugin.

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch:better-paseo-patch
```

Open **Settings → Plugins → Better Paseo Patch**. The manager selects a bundle by installed Better Paseo version and official Git revision. Apply the bundle to install all three changes, or restore it to reload the original files from that installation. After an official update, check the manager for the bundle matching the new version.

Keep **Plugin markdown for replies** enabled for formulas and reply spacing. When **Enhanced prompt bubble** is enabled, user messages use Paseo's built-in bubble to display images and attachments.
