# GPT-SoVITS Adapter for NextChat

This adapter exposes an OpenAI-compatible local speech endpoint for NextChat:

```text
POST http://127.0.0.1:5050/v1/audio/speech
```

It forwards requests to a local GPT-SoVITS API:

```text
http://127.0.0.1:9880/tts
```

## What Is Included

```text
server.js
package.json
package-lock.json
.env.example
```

## What Is Not Included

This folder does not include GPT-SoVITS itself, model weights, training audio, or private voice files.

Do not commit:

```text
node_modules/
voice_profiles/
*.wav
*.mp3
*.flac
*.pth
*.ckpt
*.bin
*.onnx
```

## Expected Voice Profile Layout

By default, the adapter looks for voice profiles next to this adapter folder:

```text
tts/
├── gpt-sovits-adapter/
└── voice_profiles/
    └── my_voice/
        ├── ref.wav
        ├── prompt.txt
        └── meta.json
```

You can override the path with `VOICE_PROFILES_ROOT`.

## Start

Install dependencies:

```powershell
npm install
```

Start the adapter:

```powershell
npm start
```

The adapter should print:

```text
GPT-SoVITS Adapter listening on http://127.0.0.1:5050
```

GPT-SoVITS API must also be running on `http://127.0.0.1:9880/tts`.
