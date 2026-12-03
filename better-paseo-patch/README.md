# Better Paseo Patch

[简体中文](README-zh.md) · [Installation and use](../README-en.md)

The settings page matches the bundle to the installed Better Paseo version and official Git revision. Apply or restore all three changes together. Disabling the manager restores the original files when the backed-up installation is still present and the files match the saved checksums.

## Command line

```sh
npm run patch:better-paseo -- status
npm run patch:better-paseo -- apply
npm run patch:better-paseo -- restore
```

## Build release bundles

Add the new official version and commit to [the catalog](patches/catalog.json) and supply its combined source diff as `patches/better-paseo-<version>.patch`. Set the manager package version to the newest Better Paseo version. From this directory in the complete repository, use a Git checkout containing those official commits.

```sh
npm ci --ignore-scripts
npm run patch:better-paseo -- prebuild /path/to/better-paseo-checkout
```

Builds target the newest five catalog versions. The build verifies the retained bundles before removing obsolete bundle manifests and unreferenced gzip files. Each version has one manifest and content-addressed compressed files, so identical formula resources are shared. The manager verifies the selected bundle before replacing installed files.

The MathJax renderer runs on the Paseo daemon. Its sources and notices are included in the repository.
