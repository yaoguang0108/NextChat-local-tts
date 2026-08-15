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


