## 1. 源资源是什么

本项目基于开源项目 **NextChat** 二次开发。

当前 Git 远程仓库：

```text
https://github.com/ChatGPTNextWeb/NextChat.git
```

从 `README_CN.md`、`README.md`、`package.json` 可确认，NextChat 是一个可自部署的 AI 聊天 Web 应用，主要用于一键部署私人 ChatGPT 网页应用，并支持 Claude、GPT-4、Gemini Pro、DeepSeek 等模型。

原始项目不是从零开发，开始时已经具备：

- AI 聊天界面和多会话管理；
- 模型配置、设置页、访问控制；
- Prompt / Mask 模板；
- Markdown、公式、代码高亮、Mermaid 等渲染能力；
- OpenAI、Claude、Gemini、DeepSeek、通义、豆包等模型客户端；
- Next.js 服务端 API 代理；
- 原有 OpenAI-TTS / Edge-TTS 设置与代码；
- Realtime Chat 语音相关代码；
- PWA / Tauri 桌面端相关能力。

原项目技术栈主要包括：

```text
Next.js 14
React 18
TypeScript
Sass / SCSS
Zustand
React Router
Yarn 1.22.19
Tauri
Jest
```

本次二次开发额外接入了一个已经跑通的本地 TTS Adapter：

```text
POST http://127.0.0.1:5050/v1/audio/speech
```

请求格式：

```json
{
  "model": "gpt-sovits-trained",
  "voice": "my_voice",
  "input": "English text to speak.",
  "response_format": "wav"
}
```

返回格式：

```text
wav 音频二进制
```

本地 TTS Adapter 后面依赖 GPT-SoVITS。以下目录没有在本次 NextChat 改动中修改：

```text
D:\codexprogram\TTS\GPT-SoVITS
D:\codexprogram\TTS\gpt-sovits-adapter
D:\codexprogram\TTS\voice_profiles
```

当前 NextChat 工作区无法确认 GPT-SoVITS 与 Adapter 的完整源码、训练配置、依赖文件和真实启动脚本。


