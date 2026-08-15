const express = require("express");
const cors = require("cors");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 5050);
const GPT_SOVITS_TTS_URL =
  process.env.GPT_SOVITS_TTS_URL || "http://127.0.0.1:9880/tts";
const VOICE_PROFILES_ROOT =
  process.env.VOICE_PROFILES_ROOT ||
  path.resolve(__dirname, "..", "voice_profiles");
const DEFAULT_VOICE = process.env.DEFAULT_VOICE || "my_voice";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

function errorBody(message, details) {
  const error = { message };
  if (details) {
    error.details = details;
  }
  return { error };
}

function isSafeVoiceName(voice) {
  return typeof voice === "string" && /^[A-Za-z0-9_-]+$/.test(voice);
}

async function readVoiceMeta(profileDir, voice) {
  const metaPath = path.join(profileDir, "meta.json");
  const defaults = {
    voice,
    prompt_lang: "en",
    text_lang: "en",
  };

  if (!(await fs.pathExists(metaPath))) {
    console.warn(`[voice:${voice}] meta.json not found; using English defaults.`);
    return defaults;
  }

  try {
    const meta = await fs.readJson(metaPath);
    return {
      ...defaults,
      ...meta,
      prompt_lang: meta.prompt_lang || "en",
      text_lang: meta.text_lang || "en",
    };
  } catch (error) {
    throw new Error(`Unable to parse ${metaPath}: ${error.message}`);
  }
}

async function listVoices() {
  if (!(await fs.pathExists(VOICE_PROFILES_ROOT))) {
    return [];
  }

  const entries = await fs.readdir(VOICE_PROFILES_ROOT, { withFileTypes: true });
  const voices = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || !isSafeVoiceName(entry.name)) {
      continue;
    }

    const profileDir = path.join(VOICE_PROFILES_ROOT, entry.name);
    const meta = await readVoiceMeta(profileDir, entry.name);
    voices.push({
      id: entry.name,
      voice: meta.voice || entry.name,
      prompt_lang: meta.prompt_lang || "en",
      text_lang: meta.text_lang || "en",
      description: meta.description || "",
    });
  }

  return voices;
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "gpt-sovits-adapter",
  });
});

app.get("/voices", async (_req, res) => {
  try {
    const voices = await listVoices();
    res.json({ voices });
  } catch (error) {
    console.error("Failed to list voices:", error);
    res.status(500).json(errorBody("Failed to list voice profiles.", error.message));
  }
});

app.post("/v1/audio/speech", async (req, res) => {
  try {
    const input = typeof req.body?.input === "string" ? req.body.input.trim() : "";
    if (!input) {
      return res.status(400).json(errorBody("Missing required field: input."));
    }

    const voice = req.body?.voice || DEFAULT_VOICE;
    if (!isSafeVoiceName(voice)) {
      return res.status(400).json(errorBody("Invalid voice name."));
    }

    const profileDir = path.join(VOICE_PROFILES_ROOT, voice);
    if (!(await fs.pathExists(profileDir))) {
      return res.status(404).json(errorBody(`Voice profile not found: ${voice}.`));
    }

    const refAudioPath = path.join(profileDir, "ref.wav");
    const promptPath = path.join(profileDir, "prompt.txt");

    if (!(await fs.pathExists(refAudioPath))) {
      return res.status(500).json(errorBody(`Reference audio is missing: ${refAudioPath}`));
    }

    if (!(await fs.pathExists(promptPath))) {
      return res.status(500).json(errorBody(`Prompt text file is missing: ${promptPath}`));
    }

    const promptText = (await fs.readFile(promptPath, "utf8")).trim();
    if (!promptText) {
      return res.status(500).json(errorBody(`Prompt text file is empty: ${promptPath}`));
    }

    let meta;
    try {
      meta = await readVoiceMeta(profileDir, voice);
    } catch (error) {
      console.error(`[voice:${voice}] Invalid meta.json:`, error);
      return res.status(500).json(errorBody("Voice metadata is invalid.", error.message));
    }

    const payload = {
      text: input,
      text_lang: meta.text_lang || "en",
      ref_audio_path: refAudioPath,
      prompt_text: promptText,
      prompt_lang: meta.prompt_lang || "en",
      media_type: "wav",
      streaming_mode: false,
    };

    let upstream;
    try {
      upstream = await axios.post(GPT_SOVITS_TTS_URL, payload, {
        responseType: "arraybuffer",
        timeout: 300000,
        validateStatus: () => true,
        proxy: false,
      });
    } catch (error) {
      const unavailable = error.code === "ECONNREFUSED" || error.code === "ECONNRESET";
      const status = unavailable ? 503 : 502;
      const message = unavailable
        ? `GPT-SoVITS API is not running or is unreachable at ${GPT_SOVITS_TTS_URL}.`
        : "Failed to request GPT-SoVITS API.";
      console.error(message, error.message);
      return res.status(status).json(errorBody(message, error.message));
    }

    if (upstream.status < 200 || upstream.status >= 300) {
      const details = Buffer.from(upstream.data || "")
        .toString("utf8")
        .slice(0, 2000);
      console.error(`GPT-SoVITS API returned HTTP ${upstream.status}:`, details);
      return res
        .status(502)
        .json(errorBody(`GPT-SoVITS API returned HTTP ${upstream.status}.`, details));
    }

    const audio = Buffer.from(upstream.data);
    res.set({
      "Content-Type": "audio/wav",
      "Content-Length": String(audio.length),
      "Content-Disposition": "inline; filename=audio.wav",
    });
    return res.status(200).send(audio);
  } catch (error) {
    console.error("Unexpected speech request error:", error);
    return res.status(500).json(errorBody("Unexpected Adapter error.", error.message));
  }
});

app.use((error, _req, res, _next) => {
  console.error("Unhandled request error:", error);
  if (error instanceof SyntaxError && "body" in error) {
    return res.status(400).json(errorBody("Invalid JSON request body."));
  }
  return res.status(500).json(errorBody("Internal Adapter error."));
});

app.listen(PORT, HOST, () => {
  console.log(`GPT-SoVITS Adapter listening on http://${HOST}:${PORT}`);
  console.log(`Voice profiles: ${VOICE_PROFILES_ROOT}`);
  console.log(`GPT-SoVITS API: ${GPT_SOVITS_TTS_URL}`);
});
