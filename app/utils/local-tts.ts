const LOCAL_TTS_ENDPOINT = "http://127.0.0.1:5050/v1/audio/speech";
const LOCAL_TTS_MODEL = "gpt-sovits-trained";
const DEFAULT_LOCAL_TTS_VOICE = "my_voice";
const MIN_CHUNK_LENGTH = 80;
const MAX_CHUNK_LENGTH = 360;
const PREFETCH_COUNT = 2;

type SpeechAudioResult =
  | {
      audio: ArrayBuffer;
      error?: never;
    }
  | {
      audio?: never;
      error: unknown;
    };

export async function speakWithLocalTTS(
  text: string,
  voice = DEFAULT_LOCAL_TTS_VOICE,
) {
  const input = text.trim();

  if (!input) {
    throw new Error("Local TTS input text is empty.");
  }

  const chunks = splitTextIntoSpeechChunks(input);
  const audioContext = new AudioContext();
  const playbackTimeline = {
    nextPlayTime: audioContext.currentTime,
  };
  const playbackTasks: Promise<void>[] = [];
  const pendingSpeechAudio: Promise<SpeechAudioResult>[] = [];
  let nextChunkIndex = 0;

  try {
    await audioContext.resume();

    while (
      nextChunkIndex < chunks.length &&
      pendingSpeechAudio.length < PREFETCH_COUNT
    ) {
      pendingSpeechAudio.push(
        toSpeechAudioResult(requestSpeechAudio(chunks[nextChunkIndex], voice)),
      );
      nextChunkIndex += 1;
    }

    while (pendingSpeechAudio.length > 0) {
      const speechAudioPromise = pendingSpeechAudio.shift();
      if (!speechAudioPromise) break;

      const speechAudio = await speechAudioPromise;

      if (nextChunkIndex < chunks.length) {
        pendingSpeechAudio.push(
          toSpeechAudioResult(
            requestSpeechAudio(chunks[nextChunkIndex], voice),
          ),
        );
        nextChunkIndex += 1;
      }

      if ("error" in speechAudio) {
        throw normalizeError(speechAudio.error);
      }

      const audioBuffer = await audioContext.decodeAudioData(speechAudio.audio);
      playbackTasks.push(
        scheduleAudioBuffer(audioContext, audioBuffer, playbackTimeline),
      );
    }

    await Promise.all(playbackTasks);
  } finally {
    await audioContext.close();
  }
}

function splitTextIntoSpeechChunks(text: string) {
  const normalizedText = text.replace(/\s+/g, " ").trim();
  const sentences =
    normalizedText.match(/[^.!?]+[.!?]+["')\]]?|[^.!?]+$/g) ?? [];

  const chunks: string[] = [];
  let currentChunk = "";

  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) continue;

    if (trimmedSentence.length > MAX_CHUNK_LENGTH) {
      flushChunk(chunks, currentChunk);
      currentChunk = "";
      chunks.push(...splitLongText(trimmedSentence));
      continue;
    }

    const nextChunk = currentChunk
      ? `${currentChunk} ${trimmedSentence}`
      : trimmedSentence;

    if (nextChunk.length > MAX_CHUNK_LENGTH) {
      flushChunk(chunks, currentChunk);
      currentChunk = trimmedSentence;
    } else {
      currentChunk = nextChunk;
    }
  }

  flushChunk(chunks, currentChunk);

  const mergedChunks = mergeShortChunks(chunks);

  return mergedChunks.length > 0 ? mergedChunks : [normalizedText];
}

function mergeShortChunks(chunks: string[]) {
  const mergedChunks: string[] = [];

  for (const chunk of chunks) {
    const lastChunk = mergedChunks.at(-1);

    if (
      lastChunk &&
      lastChunk.length < MIN_CHUNK_LENGTH &&
      `${lastChunk} ${chunk}`.length <= MAX_CHUNK_LENGTH
    ) {
      mergedChunks[mergedChunks.length - 1] = `${lastChunk} ${chunk}`;
      continue;
    }

    mergedChunks.push(chunk);
  }

  return mergedChunks;
}

function splitLongText(text: string) {
  const chunks: string[] = [];
  let remainingText = text.trim();

  while (remainingText.length > MAX_CHUNK_LENGTH) {
    const splitIndex =
      remainingText.lastIndexOf(" ", MAX_CHUNK_LENGTH) > 0
        ? remainingText.lastIndexOf(" ", MAX_CHUNK_LENGTH)
        : MAX_CHUNK_LENGTH;

    chunks.push(remainingText.slice(0, splitIndex).trim());
    remainingText = remainingText.slice(splitIndex).trim();
  }

  flushChunk(chunks, remainingText);

  return chunks;
}

function flushChunk(chunks: string[], chunk: string) {
  const trimmedChunk = chunk.trim();

  if (trimmedChunk) {
    chunks.push(trimmedChunk);
  }
}

function toSpeechAudioResult(
  promise: Promise<ArrayBuffer>,
): Promise<SpeechAudioResult> {
  return promise.then(
    (audio) => ({ audio }),
    (error) => ({ error }),
  );
}

function normalizeError(error: unknown) {
  return error instanceof Error
    ? error
    : new Error("Local TTS request failed.");
}

async function requestSpeechAudio(text: string, voice: string) {
  const response = await fetch(LOCAL_TTS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: LOCAL_TTS_MODEL,
      voice,
      input: text,
      response_format: "wav",
    }),
  });

  if (!response.ok) {
    let detail = "";
    try {
      detail = await response.text();
    } catch {
      detail = response.statusText;
    }

    throw new Error(
      `Local TTS request failed: ${response.status} ${detail}`.trim(),
    );
  }

  const audio = await response.arrayBuffer();

  if (audio.byteLength === 0) {
    throw new Error("Local TTS returned empty audio.");
  }

  return audio;
}

function scheduleAudioBuffer(
  audioContext: AudioContext,
  audioBuffer: AudioBuffer,
  timeline: { nextPlayTime: number },
) {
  const source = audioContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioContext.destination);

  return new Promise<void>((resolve, reject) => {
    const startTime = Math.max(audioContext.currentTime, timeline.nextPlayTime);
    timeline.nextPlayTime = startTime + audioBuffer.duration;

    source.onended = () => {
      source.disconnect();
      resolve();
    };

    try {
      source.start(startTime);
    } catch (error) {
      source.disconnect();
      reject(error);
    }
  });
}
