# Better Paseo Patch

[简体中文](README-zh.md)

## Source patch manager

Use Better Paseo Patch to apply, check, and restore the LaTeX and reply-footer spacing patches for the official Better Paseo plugin. Disabling the manager restores its source patches from backup and reloads Better Paseo if it is enabled.

Keep **Plugin markdown for replies** enabled when using the manager's LaTeX patch. See the [patch manager installation and usage guide](better-paseo-patch/README.md).

## Standalone Markdown renderer

A separate Paseo plugin that adds LaTeX rendering to assistant replies. It uses the reply renderer from Better Paseo 1.8.0 and reads Better Paseo's display and translation preferences from the same daemon. Better Paseo can be updated independently. [Renderer baseline](https://github.com/RoundRedDot/better-paseo/tree/e1c0c35e729361fcd5d5bb125831808f4296f0ac)

### Install

Requires Paseo 0.18 or later, Better Paseo, and Node.js 22 or later on the daemon host. When the daemon's Git client has access to this repository, install directly from Git.

```sh
paseo plugin install github:JunzhouChen-hct/better-paseo-patch --ref markdown-patch
```

For a directory installation, run these commands in the checkout on the daemon host.

```sh
npm ci --ignore-scripts
npm run prepare:math
npm run build:client
npm run typecheck
paseo plugin install "$PWD"
```

In **Settings → Plugins → Better Paseo**, turn off **Plugin markdown for replies** so the companion renders replies. Leave Better Paseo enabled for the Tasks board, activity rows, and settings.

### Write formulas

Use `$...$` or `\(...\)` for inline formulas, including table cells. Use `$$...$$`, `\[...\]` or a fenced `math` block for display formulas. The MathJax renderer and Chinese font run on the daemon. See [third-party notices](third-party/math/README.md) for the math implementation and licenses.

Formulas render when the reply finishes. An incomplete or unsupported formula remains visible as LaTeX source.

```latex
$$\int_0^1 x^2\,dx = \frac{1}{3}$$
```

### Data and network access

- The Paseo daemon serving the conversation typesets formula text with MathJax and resvg and returns a PNG to the client. Formula rendering requires no external service.
- Translation is off by default. If enabled and requested, the selected text or reply goes to the translation service configured in Better Paseo.
- Public-link title previews may request the destination page on hover. When Google favicons are enabled, Google's favicon service receives the linked site's hostname.
- Better Paseo settings and translation credentials are read at runtime from the daemon's data directories.

### Switch back

Disable **Better Paseo Markdown Patch** and turn **Plugin markdown for replies** back on in Better Paseo. The companion tracks the reply-renderer baseline linked above until its own code is updated.
