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


