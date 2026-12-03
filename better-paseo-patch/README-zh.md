# Better Paseo Patch

[English](README.md) · [安装与使用](../README.md)

设置页按本机 Better Paseo 版本和官方提交匹配补丁包，三项改动一起应用和回退。停用管理器时，如果原安装仍在且文件校验通过，管理器也会恢复官方文件。

## 命令行

```sh
npm run patch:better-paseo -- status
npm run patch:better-paseo -- apply
npm run patch:better-paseo -- restore
```

## 发布补丁包

在[补丁目录](patches/catalog.json)登记新版本和对应的官方提交，添加整包源码差异 `patches/better-paseo-<版本>.patch`，并将管理器包版本同步到 Better Paseo 的最新版。在完整源码仓库的本目录运行以下命令，传入包含目标提交的 Git 仓库。

```sh
npm ci --ignore-scripts
npm run patch:better-paseo -- prebuild /path/to/better-paseo-checkout
```

出包窗口最多五个版本。所有保留的包校验通过后，出包脚本清理过期清单和无人引用的压缩文件。每个版本有一份整包清单，内容相同的压缩文件共用一份。应用时，管理器先校验整包，再替换安装文件。

MathJax 在 Paseo 守护进程端渲染。公式实现和许可随源码提供。
