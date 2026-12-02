# Better Paseo Patch

[English](README.md)

## 源码补丁管理器

Better Paseo Patch 可以检查、应用和回退官方 Better Paseo 的公式渲染和回复底栏间距补丁。停用管理器时，它会从备份回退源码补丁，并重载已启用的 Better Paseo。

使用管理器的公式补丁时，请开启官方 Better Paseo 的「回复使用插件 Markdown」。详见[补丁管理器安装和使用说明](better-paseo-patch/README-zh.md)。

## 独立 Markdown 渲染插件

适用于 Paseo 0.18 及以上。插件复用 [Better Paseo 1.8.0](https://github.com/RoundRedDot/better-paseo/tree/e1c0c35e729361fcd5d5bb125831808f4296f0ac) 的助手回复布局，回复结束后在本地排版 LaTeX。未闭合或无法排版的公式显示源码。

在 Paseo 守护进程所在机器上，用 Node.js 22 或以上版本进入本目录执行。

```sh
npm ci --ignore-scripts
npm run prepare:math
npm run build:client
npm run typecheck
paseo plugin install "$PWD"
```

在 **设置 → 插件 → Better Paseo** 中关闭 **回复使用插件 Markdown**。继续启用 Better Paseo，以使用任务看板和工具卡片。新插件从同一守护进程读取 Better Paseo 的显示和翻译设置。

行内公式用 `$...$` 或 `\(...\)`，表格单元格也支持。块级公式用 `$$...$$`、`\[...\]` 或 `math` 代码块。MathJax 和中文字体在守护进程端运行。公式实现及许可见[第三方说明](third-party/math/README.md)。

恢复原版回复渲染时，重新开启 **回复使用插件 Markdown** 并停用 **Better Paseo Markdown Patch**。独立插件的排版基于上述 Better Paseo 版本，原版升级后可继续单独使用。
