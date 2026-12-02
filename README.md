# Better Paseo Patch

[English](README-en.md)

## 插件作用

Better Paseo Patch 用来管理官方 Better Paseo 的补丁。在 Paseo 的「设置 → 插件 → Better Paseo Patch」里，可以检查补丁状态、应用或回退补丁。停用管理器时，已应用的源码补丁会从备份自动回退。

## 当前功能

- **LaTeX 公式渲染** — 在桌面端、网页端和手机端的已完成回复中显示行内公式、块级公式和表格公式。
- **回复底栏间距** — 在桌面端和网页端，为助手回复底栏和下一条用户消息留出间距。在 iOS 和 Android 原生 App 上，间距加在 Better Paseo 的回复元数据底栏下方。Paseo 自带的复制和 Fork 工具栏由宿主布局。
- **增强提问气泡** — 修复开启官方「增强提问气泡」时图片和附件预览丢失的问题。Paseo 0.18 的附件数据由宿主管理，应用补丁后，用户消息交回 Paseo 自带的气泡渲染。

这三项补丁为 Better Paseo 1.8.0（`e1c0c35e7293`）提供预编译产物。其他提交通过源码匹配检查后，可以现场构建。

## 安装

需要 Paseo 0.18 或以上、Node.js 22 或以上，以及已安装的官方 Better Paseo。在 Paseo 守护进程所在机器上执行下面的命令。

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch:better-paseo-patch
```

要使用底栏间距，请开启官方 Better Paseo 的「回复使用插件 Markdown」。已应用旧版间距补丁时，点击「检查全部」，勾选该补丁，再点击「应用选中」安装新版。要修复官方增强气泡的附图预览，请应用「增强提问气泡」补丁，并开启官方同名设置。

### 使用公式补丁

通过上面的命令安装时，管理器会直接使用同一仓库中的公式源码。如果只拷贝了管理器目录，可将 Better Paseo Markdown Patch 源码放在旁边，或在同一台主机上安装它作为源码依赖。

保持官方 Better Paseo 的「回复使用插件 Markdown」开启，然后在补丁管理器里应用「LaTeX 公式渲染」。
