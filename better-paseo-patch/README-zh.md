# Better Paseo Patch

[English](README.md)

管理官方 Better Paseo 的源码补丁。LaTeX 补丁在桌面、网页和手机原生 App 的已完成回复中排版行内、块级和表格公式。

## 安装

需要 Paseo 0.18 或以上、官方 Better Paseo 和守护进程主机上的 Node.js 22 或以上。从本目录执行以下命令。

```sh
npm ci --ignore-scripts
npm run typecheck
paseo plugin install "$PWD"
```

在 **设置 → 插件 → Better Paseo Patch** 打开补丁管理。列表显示当前官方版本、每项补丁的适配版本和文件状态。「检查全部」会重新核对官方版本和所有补丁的文件校验值。点击「应用」或「回退」后，页面会显示运行进度和结果。

LaTeX 补丁复用已安装的 Better Paseo Markdown Patch 源码和本地公式资源。先在渲染插件目录执行 `npm run prepare:math`，再应用源码补丁。保持官方 Better Paseo 的「回复使用插件 Markdown」开启，公式和工具折叠由官方渲染器一起显示。

点击「回退」可撤销单项补丁。停用 Better Paseo Patch 后，管理器会从备份还原原始文件，并重载已启用的 Better Paseo。如果官方安装已被替换，或运行文件有补丁之外的改动，管理器会保留备份。重新启用后，可按需应用补丁。点击「检查全部」可查看当前状态。

## 命令行

```sh
npm run patch:better-paseo -- status
npm run patch:better-paseo -- apply latex
npm run patch:better-paseo -- restore latex
```

补丁以官方 Git 提交为基线。应用时重新构建已选中的补丁，备份安装文件并重载同一个 Better Paseo。新条目放在 [补丁列表](patches/catalog.json)，并提供对应官方提交的源码 diff。

MathJax 在守护进程端渲染。公式实现和许可随 Better Paseo Markdown Patch 源码提供。
