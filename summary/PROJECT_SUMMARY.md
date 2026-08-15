# NextChat 本地 TTS 接入项目结束总结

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

## 2. 我们做了什么

本次目标是在 NextChat 的 AI 回复消息旁边增加一个固定的本地“朗读”按钮，通过本地 GPT-SoVITS Adapter 播放 AI 回复文本。

目标限制：

- 只对 AI 回复显示朗读按钮；
- 用户消息不显示朗读按钮；
- 第一版只支持英文朗读；
- 固定音色 `my_voice`；
- 不做设置页；
- 不做多音色管理；
- 不上传音色；
- 不自动朗读；
- 不调用 OpenAI TTS；
- 不调用浏览器系统 TTS；
- 只调用本地接口 `127.0.0.1:5050/v1/audio/speech`。

### 已完成：新增本地 TTS 工具模块

新增文件：

```text
app/utils/local-tts.ts
```

该文件负责：

- 固定调用本地 TTS Adapter；
- 固定模型 `gpt-sovits-trained`；
- 固定默认音色 `my_voice`；
- 校验空文本；
- 文本切分；
- 短句合并；
- 音频预取；
- Web Audio API 连续播放；
- 抛出清晰错误。

当前核心常量：

```ts
const LOCAL_TTS_ENDPOINT = "http://127.0.0.1:5050/v1/audio/speech";
const LOCAL_TTS_MODEL = "gpt-sovits-trained";
const DEFAULT_LOCAL_TTS_VOICE = "my_voice";
const MIN_CHUNK_LENGTH = 80;
const MAX_CHUNK_LENGTH = 360;
const PREFETCH_COUNT = 2;
```

对外函数：

```ts
speakWithLocalTTS(text: string, voice = "my_voice")
```

### 已完成：在 AI 回复消息操作区增加“朗读”按钮

修改文件：

```text
app/components/chat.tsx
```

新增本地朗读调用：

```ts
async function localSpeech(text: string) {
  try {
    await speakWithLocalTTS(text, "my_voice");
  } catch (e) {
    console.error("[Local TTS]", e);
    showToast(
      "本地 TTS 服务未启动或生成失败，请确认 GPT-SoVITS API 和 TTS Adapter 已启动。",
    );
  }
}
```

新增按钮位置在 AI 回复消息操作区，靠近复制、重试、删除、Pin 等按钮：

```tsx
{!isUser &&
  message.role === "assistant" && (
    <ChatAction
      text="朗读"
      icon={<SpeakIcon />}
      onClick={() =>
        localSpeech(
          getMessageTextContent(message),
        )
      }
    />
  )}
```

### 已完成：替换消息操作区原 TTS 调用路径

原项目消息区已有一套依赖设置页的 TTS 逻辑，包含：

```text
OpenAI-TTS
Edge-TTS
config.ttsConfig.enable
```

本次新增的“朗读”按钮不再依赖该设置页逻辑，而是固定调用本地 Adapter。

需要注意：`app/components/tts-config.tsx`、`app/utils/ms_edge_tts.ts` 等原项目 TTS 文件仍存在，但当前新增的本地“朗读”按钮不使用它们。

### 已完成：TTS 播放体验优化

优化过程分四步：

1. **整段播放跑通**

   ```text
   整段文本 -> 一次请求 Adapter -> 返回完整 wav -> 播放
   ```

   结果：功能跑通，但长文本首次等待较慢。

2. **按句切分，第一句先播放**

   ```text
   整段文本 -> 按英文 . ? ! 切分 -> 第一段生成完先播放 -> 后续继续排队
   ```

   结果：首次出声速度明显提升。

3. **预取队列加深**

   ```ts
   const PREFETCH_COUNT = 2;
   ```

   逻辑：

   ```text
   开始时预取前 2 段音频
   播放过程中每消费 1 段，就补 1 段请求
   ```

   结果：段间等待减少。

4. **合并短句 + Web Audio API 连续播放**

   短句合并：

   ```ts
   const MIN_CHUNK_LENGTH = 80;
   const MAX_CHUNK_LENGTH = 360;
   ```

   播放层改为：

   ```text
   fetch wav
     -> response.arrayBuffer()
     -> AudioContext.decodeAudioData()
     -> AudioBufferSourceNode
     -> 按 nextPlayTime 放入统一播放时间轴
   ```

   结果：用户确认优化效果明显，并对当前成果满意。

最终完整功能流程：

```text
用户点击 AI 回复旁边的“朗读”
  ↓
chat.tsx 获取 assistant 消息正文
  ↓
localSpeech()
  ↓
speakWithLocalTTS(text, "my_voice")
  ↓
清理文本并按英文标点切分
  ↓
合并过短分段，控制每段长度
  ↓
并行预取前 2 段音频
  ↓
逐段请求本地 Adapter
  ↓
Adapter 返回 wav ArrayBuffer
  ↓
AudioContext 解码
  ↓
按 nextPlayTime 排入播放时间轴
  ↓
浏览器连续播放本地 GPT-SoVITS 生成的语音
```

## 3. 遇到了什么困难

### 问题 1：项目结构需要先理解

NextChat 目录较多，涉及 `components`、`store`、`client`、`api`、`masks` 等模块。开始时需要确认消息渲染和操作按钮具体在哪里。

### 问题 2：本地开发启动存在警告

运行 `yarn dev` 时出现过：

```text
DeprecationWarning
npm warn Unknown env config
Browserslist: caniuse-lite is outdated
webpack cache warning
```

这些警告容易被误判为启动失败。

### 问题 3：不配置真实模型 API Key 时仍希望先看 UI

NextChat README 默认要求准备 API Key，但本项目早期需要先打开 UI 验证结构。

### 问题 4：朗读失败时服务链路不容易判断

朗读功能依赖：

```text
NextChat
TTS Adapter
GPT-SoVITS API
```

任意一层异常都会导致页面报“本地 TTS 服务未启动或生成失败”。

### 问题 5：GPT-SoVITS Conda 环境问题

遇到过普通 PowerShell 无法识别 Conda：

```text
conda: The term 'conda' is not recognized
```

也遇到过 GPT-SoVITS 相关 DLL 错误：

```text
无法定位程序输入点 g_libintl_bindtextdomain_codeset 于动态链接库
D:\miniconda\envs\GPTSoVits\Library\bin\glib-2.0-0.dll
```

### 问题 6：整段 TTS 生成慢

初版一次性请求整段文本，浏览器必须等完整 wav 返回后才能播放，导致长文本首次等待明显。

### 问题 7：切句后段间卡壳

切句后首句更快播放，但段与段之间出现卡顿。原因包括：

- 下一段音频可能尚未生成完；
- 短句切分太碎；
- 每段使用 `new Audio()` 都有播放器启动成本。

### 问题 8：全量 lint 存在项目既有问题

全量 lint 曾遇到：

```text
Cannot read properties of undefined (reading 'loc')
Occurred while linting app/constant.ts:1
Rule: "unused-imports/no-unused-imports"
```

这不是本次本地 TTS 改动引入的问题。

## 4. 如何解决这些困难

### 问题 1：项目结构不清楚

**现象：** 不知道应该在哪个文件添加朗读按钮。

**原因：** NextChat 是完整应用，分层较多。

**解决方案：** 只读分析 README、`package.json`、`app/page.tsx`、`app/layout.tsx`、`app/components/home.tsx`、`app/components/chat.tsx`、`app/store`、`app/client`、`app/api`。

**最终结果：** 确认消息渲染和按钮区在 `app/components/chat.tsx`，通用本地 TTS 逻辑放入 `app/utils/local-tts.ts`。

### 问题 2：启动警告

**现象：** `yarn dev` 输出多个 warning。

**原因：** Next.js、webpack、Browserslist、npm 配置相关 warning 在开发模式常见。

**解决方案：** 用以下标准判断启动成功：

```text
Local: http://localhost:3000
✓ Ready
浏览器能打开 http://localhost:3000
```

**最终结果：** NextChat UI 成功启动并可使用。

### 问题 3：不配置 API Key 先看 UI

**现象：** 不想一开始配置真实 Key。

**原因：** UI 可以启动，但真实聊天请求需要模型配置。

**解决方案：** 先运行：

```powershell
cd D:\codexprogram\NextChat
yarn dev
```

**最终结果：** 成功先跑通 UI，再继续本地 TTS 接入。

### 问题 4：判断哪个服务未启动

**现象：** 页面提示本地 TTS 失败。

**原因：** NextChat、Adapter、GPT-SoVITS API 三层链路中任一层都可能失败。

**解决方案：** 使用端口检查：

```powershell
Test-NetConnection 127.0.0.1 -Port 3000
Test-NetConnection 127.0.0.1 -Port 5050
```

并直接测试 Adapter 的 `/v1/audio/speech`。

**最终结果：** 曾确认过 `3000` 与 `5050` 都可连，但短文本请求 5050 超时，问题更可能在 Adapter 后面的 GPT-SoVITS 生成链路。

### 问题 5：Conda / GPT-SoVITS 启动

**现象：** 普通 PowerShell 无法执行 `conda activate GPTSoVits`。

**原因：** PowerShell 未加载 Conda。

**解决方案：** 建议使用 Miniconda Prompt / Anaconda Prompt：

```bat
cd /d D:\codexprogram\TTS\GPT-SoVITS
conda activate GPTSoVits
```

成功后应看到：

```text
(GPTSoVits) D:\codexprogram\TTS\GPT-SoVITS>
```

**最终结果：** 明确 GPT-SoVITS API 必须优先正常启动，Adapter 才能稳定生成语音。

### 问题 6：整段生成慢

**现象：** 朗读长回复时等待时间长。

**原因：** 一次请求整段文本，必须等完整 wav 返回。

**解决方案：** 按句切分并让第一段先播放。

**最终结果：** 首次出声速度明显提升。

### 问题 7：段间卡壳

**现象：** 切句后段与段之间不够顺。

**原因：** 下一段生成不及时、短句太碎、`new Audio()` 重复启动。

**解决方案：**

1. 增加预取队列：

   ```ts
   const PREFETCH_COUNT = 2;
   ```

2. 合并短句：

   ```ts
   const MIN_CHUNK_LENGTH = 80;
   const MAX_CHUNK_LENGTH = 360;
   ```

3. 改为 Web Audio API 时间轴播放：

   ```text
   AudioContext
   decodeAudioData
   AudioBufferSourceNode
   nextPlayTime
   ```

**最终结果：** 用户确认优化效果明显，并满意当前成果。

### 问题 8：全量 lint 不稳定

**现象：** 全量 lint 卡在项目既有规则异常。

**原因：** `app/constant.ts` 与 `unused-imports/no-unused-imports` 规则之间存在既有问题。

**解决方案：** 使用：

```powershell
yarn tsc --noEmit
```

以及针对改动文件运行：

```powershell
node node_modules\eslint\bin\eslint.js app\components\chat.tsx app\utils\local-tts.ts
```

**最终结果：** 本地 TTS 相关改动通过 TypeScript 检查；目标文件 ESLint 为 0 errors，剩余 4 个 warning 是 `chat.tsx` 原有 Hook / img 警告。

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

## 6. 项目运行方式

### 运行环境

从 README 和 `package.json` 可确认：

```text
操作系统：当前开发环境为 Windows
Node.js：README 要求 NodeJS >= 18
包管理器：Yarn 1.22.19
前端框架：Next.js 14
```

本地 TTS 链路还需要：

```text
Python
Conda / Miniconda
GPT-SoVITS 运行环境
GPT-SoVITS API
本地 TTS Adapter
```

NextChat 本身不需要 GPU。GPT-SoVITS 推理通常建议 GPU / CUDA，但当前 NextChat 工作区无法确认你的 GPT-SoVITS 环境具体 CUDA、PyTorch、显卡要求。

### 启动顺序

```text
1. 启动 GPT-SoVITS API
↓
2. 启动 TTS Adapter
↓
3. 启动 NextChat
↓
4. 浏览器访问 http://localhost:3000
```

### 启动 GPT-SoVITS API

作用：打开 Miniconda Prompt / Anaconda Prompt。

建议不要使用普通 PowerShell 直接运行 `conda activate`，因为曾出现 `conda` 无法识别。

作用：进入 GPT-SoVITS 项目目录。

```bat
cd /d D:\codexprogram\TTS\GPT-SoVITS
```

作用：激活 GPT-SoVITS Conda 环境。

```bat
conda activate GPTSoVits
```

成功后命令行前缀应类似：

```text
(GPTSoVits) D:\codexprogram\TTS\GPT-SoVITS>
```

作用：启动 GPT-SoVITS API。

```bat
使用你之前已经跑通的 GPT-SoVITS API 启动命令
```

当前 NextChat 工作区无法确认该命令，因此不在此处编造。该终端窗口需要一直保持运行。

### 启动 TTS Adapter

作用：打开一个新的终端窗口。

作用：进入 Adapter 项目目录。

```powershell
cd D:\codexprogram\TTS\gpt-sovits-adapter
```

作用：启动 TTS Adapter。

```powershell
使用你之前已经跑通的 TTS Adapter 启动命令
```

当前 NextChat 工作区无法确认 Adapter 的真实启动脚本，因此不在此处编造。

Adapter 启动成功后应监听：

```text
http://127.0.0.1:5050
```

作用：检查 TTS Adapter 端口是否可连。

```powershell
Test-NetConnection 127.0.0.1 -Port 5050
```

成功时应看到：

```text
TcpTestSucceeded : True
```

该终端窗口需要一直保持运行。

### 启动 NextChat

作用：打开一个新的 PowerShell 终端。

可以在 VS Code 中打开：

```text
终端 -> 新建终端
```

作用：进入 NextChat 项目目录。

```powershell
cd D:\codexprogram\NextChat
```

作用：启动 NextChat 本地开发服务器。

```powershell
yarn dev
```

该命令来自 `package.json`：

```json
"dev": "concurrently -r \"yarn run mask:watch\" \"next dev\""
```

正常输出应包含：

```text
Local: http://localhost:3000
✓ Ready
```

该终端窗口需要一直保持运行。

### 浏览器访问

作用：打开 NextChat 页面。

```text
http://localhost:3000
```

### 测试本地朗读

测试前确认：

```text
GPT-SoVITS API 已启动
TTS Adapter 5050 已启动
NextChat 3000 已启动
```

操作：

```text
1. 打开 http://localhost:3000
2. 找到一条 AI 回复消息
3. 点击 AI 回复旁边的“朗读”
4. 浏览器应播放 my_voice 音色生成的语音
```

如果失败，优先检查：

作用：检查 NextChat 是否启动。

```powershell
Test-NetConnection 127.0.0.1 -Port 3000
```

作用：检查 TTS Adapter 是否启动。

```powershell
Test-NetConnection 127.0.0.1 -Port 5050
```

如果 `3000` 和 `5050` 都是 `True`，但朗读仍失败或超时，大概率是 Adapter 后面的 GPT-SoVITS API 未正常工作，或者生成音频耗时过长。

## 当前项目状态

- NextChat 基础聊天 UI 已可运行。
- AI 回复消息旁边已经有固定“朗读”按钮。
- “朗读”按钮只对 assistant 消息显示，用户消息不显示。
- 本地朗读已接入 `127.0.0.1:5050/v1/audio/speech`。
- 固定使用 `model = gpt-sovits-trained`，`voice = my_voice`。
- 已完成切句、短句合并、预取队列和 Web Audio API 连续播放优化。
- 当前阶段目标已经达到，并且用户已确认优化效果满意。
- 当前未做设置页、本地地址配置、多音色管理、停止播放按钮、自动朗读。
- GPT-SoVITS / Adapter 的启动脚本不在 NextChat 工作区内，当前总结无法确认真实命令。
- 如果未来继续开发，优先方向是增加播放中/停止按钮，其次再考虑设置页配置本地 TTS 地址、模型和音色。

