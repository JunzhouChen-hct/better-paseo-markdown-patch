# Better Paseo Patch

[English](README.md)

管理官方 Better Paseo 的源码补丁。LaTeX 补丁在桌面、网页和手机原生 App 的已完成回复中排版行内、块级和表格公式。底栏间距补丁在手机端为 Better Paseo 的回复元数据底栏留白。增强提问气泡补丁让 Paseo 0.18 的宿主气泡继续渲染用户消息和附件预览。

## 安装

需要 Paseo 0.18 或以上、官方 Better Paseo 和守护进程主机上的 Node.js 22 或以上。从本目录执行以下命令。

```sh
npm ci --ignore-scripts
npm run typecheck
paseo plugin install "$PWD"
```

在 **设置 → 插件 → Better Paseo Patch** 打开补丁管理。当前安装版本显示在列表上方，展开补丁可以查看适配版本。「检查全部」会重新核对官方版本和所有补丁的文件校验值。勾选需要应用或回退的补丁，点击列表上方的按钮一次执行，页面会显示每项结果。

公式和间距补丁都使用官方 Better Paseo 的「回复使用插件 Markdown」。LaTeX 补丁优先复用同一仓库中的公式源码，也可以读取同一主机已安装的 Better Paseo Markdown Patch 或旁边的同名源码目录。管理器会在构建目录准备缺失的公式资源。增强提问气泡补丁对应官方的「增强提问气泡」设置。若已应用旧版间距补丁，可在「检查全部」后勾选该补丁，再点击「应用选中」。

停用 Better Paseo Patch 后，管理器会从备份还原原始文件，并重载已启用的 Better Paseo。如果官方安装已被替换，或运行文件有补丁之外的改动，管理器会保留备份。重新启用后，可按需应用补丁。点击「检查全部」可查看当前状态。

## 命令行

```sh
npm run patch:better-paseo -- status
npm run patch:better-paseo -- apply latex
npm run patch:better-paseo -- restore latex
```

应用或回退时，管理器优先解压与官方提交和补丁组合匹配的产物。没有匹配产物时，管理器从当前官方源码构建，并压缩保存结果。维护者可以用包含官方提交的 Git 仓库生成发布产物，文件输出到 `prebuilt/`。

```sh
npm run patch:better-paseo -- prebuild /path/to/better-paseo-checkout
```

补丁以官方 Git 提交为基线。应用时重新构建已选中的补丁，备份安装文件并重载同一个 Better Paseo。新条目放在 [补丁列表](patches/catalog.json)，并提供对应官方提交的源码 diff。

MathJax 在守护进程端渲染。公式实现和许可随 Better Paseo Markdown Patch 源码提供。
