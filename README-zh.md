# Better Paseo Patch

[English](README.md)

## 插件作用

Better Paseo Patch 用来管理官方 Better Paseo 的补丁。在 Paseo 的「设置 → 插件 → Better Paseo Patch」里，可以检查补丁状态、应用或回退补丁。停用管理器时，已应用的源码补丁会从备份自动回退。

## 当前功能

- **LaTeX 公式渲染** — 在桌面端、网页端和手机端的已完成回复中显示行内公式、块级公式和表格公式。
- **回复底栏间距** — 在桌面端和网页端，为助手回复底栏和下一条用户消息留出间距。
- **增强提问气泡** — 在桌面端和网页端提供自适应气泡、Token 明细和原生图片预览。管理器可以启停已单独安装的增强提问气泡插件。

公式和间距补丁适配 Better Paseo 1.8.0（`e1c0c35e7293`）。

## 安装

需要 Paseo 0.18 或以上、Node.js 22 或以上，以及已安装的官方 Better Paseo。在 Paseo 守护进程所在机器上执行下面的命令。

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch:better-paseo-patch --ref markdown-patch
```

### 公式补丁依赖

如果要应用 LaTeX 公式补丁，再安装公式源码依赖。安装完成后可以停用该依赖插件，补丁管理器会继续复用它的源码。

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch --ref markdown-patch
paseo plugin disable better-paseo-markdown-patch
```

保持官方 Better Paseo 的「回复使用插件 Markdown」开启，然后在补丁管理器里应用「LaTeX 公式渲染」。
