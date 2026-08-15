## 5. 关键文件与目录

```text
NextChat/
├── app/
│   ├── page.tsx
│   ├── layout.tsx
│   ├── components/
│   │   ├── home.tsx
│   │   ├── chat.tsx                 # 本项目重点修改
│   │   ├── settings.tsx
│   │   ├── tts-config.tsx
│   │   └── realtime-chat/
│   │       ├── realtime-chat.tsx
│   │       └── realtime-config.tsx
│   ├── utils/
│   │   ├── local-tts.ts             # 本项目新增
│   │   ├── ms_edge_tts.ts
│   │   ├── audio.ts
│   │   └── chat.ts
│   ├── client/
│   │   ├── api.ts
│   │   └── platforms/
│   │       ├── openai.ts
│   │       ├── deepseek.ts
│   │       ├── anthropic.ts
│   │       ├── google.ts
│   │       └── ...
│   ├── api/
│   │   ├── openai.ts
│   │   ├── common.ts
│   │   ├── auth.ts
│   │   └── [provider]/
│   │       └── [...path]/
│   │           └── route.ts
│   ├── store/
│   │   ├── chat.ts
│   │   ├── config.ts
│   │   ├── access.ts
│   │   └── mask.ts
│   ├── masks/
│   │   ├── build.ts
│   │   ├── cn.ts
│   │   ├── en.ts
│   │   └── tw.ts
│   └── constant.ts
├── public/
├── package.json
├── tsconfig.json
├── .env.template
├── README.md
├── README_CN.md
└── PROJECT_SUMMARY.md
```

### 文件说明

`app/page.tsx`：Next.js 页面入口，加载 `Home`。

`app/layout.tsx`：全局布局，加载全局样式、PWA manifest、统计组件等。

`app/components/home.tsx`：前端主壳，负责路由、主题、语言、初始化等。

`app/components/chat.tsx`：聊天主组件。本项目在这里新增 AI 回复旁边的“朗读”按钮，并接入本地 TTS 调用。

`app/utils/local-tts.ts`：本项目新增文件，负责本地 TTS Adapter 请求、文本切分、短句合并、预取队列和 Web Audio API 连续播放。

`app/components/tts-config.tsx`：原项目 TTS 设置页组件，当前本地“朗读”按钮不依赖它。

`app/utils/ms_edge_tts.ts`：原项目 Edge-TTS 实现，当前本地“朗读”按钮不使用它。

`app/client/api.ts`：原项目前端模型 API 抽象，包含 `LLMApi`、`ClientApi`、`SpeechOptions` 等。

`app/client/platforms/openai.ts`：原项目 OpenAI 客户端实现，包含 OpenAI `v1/audio/speech` 调用；当前本地“朗读”按钮不走这里。

`app/api/[provider]/[...path]/route.ts`：服务端动态 API 路由分发器。

`app/store/config.ts`：原项目全局配置状态，包括模型配置、TTS 配置、Realtime 配置。

`app/store/chat.ts`：聊天会话和消息状态管理。

`app/masks/`：内置 Prompt 模板目录，`yarn dev` 会启动 `mask:watch` 生成 `public/masks.json`。

`package.json`：项目脚本和依赖入口。

`.env.template`：环境变量模板。本地 TTS Adapter 地址当前写死在 `app/utils/local-tts.ts`，未放入 `.env.local`。


