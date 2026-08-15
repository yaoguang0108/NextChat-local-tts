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


