# Better Paseo Patch

[English](README-en.md)

Better Paseo Patch 为官方 Better Paseo 提供一个整包，包含三项改动。

- **LaTeX 公式渲染**在已完成的回复中显示行内、块级和表格公式。
- **回复底栏间距**在底栏和下一条用户消息之间留出间距。
- **增强提问气泡**保留 Paseo 原生图片和附件预览。

补丁包与 Better Paseo 同版本号，当前提供 **1.8.0**（`e1c0c35`）和 **1.8.1**（`f0b9e27`）。从 1.8.0 起，发布目录滚动保留最新的五个已适配版本，每个版本一个整包。

## 安装与使用

需要 Paseo 0.18 或以上、Node.js 22 或以上，以及官方 Better Paseo。在 Paseo 守护进程所在机器运行以下命令。

```bash
paseo plugin install github:JunzhouChen-hct/better-paseo-patch:better-paseo-patch
```

打开「设置 → 插件 → Better Paseo Patch」。管理器根据同一主机上 Better Paseo 的版本和官方提交匹配补丁包。点击「应用补丁包」一次应用三项改动，点击「回退补丁包」还原同一次安装的官方文件。两种操作都会重载 Better Paseo。官方安装被更新后，可在这里检查并应用新版对应的包。

保持 Better Paseo 的「回复使用插件 Markdown」开启，以使用公式渲染和回复底栏间距。开启「增强提问气泡」时，用户消息由 Paseo 的原生气泡显示图片和附件。
