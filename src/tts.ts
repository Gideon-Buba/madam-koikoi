import axios from "axios";
import fs from "fs";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import type { Episode, SceneAudio, AudioLine, Scene } from "./types.js";

const ELEVENLABS_BASE = "https://api.elevenlabs.io/v1";

function buildNarration(scene: Scene): string {
  return scene.lines
    .map((line) => {
      if (line.character === "NARRATOR") return line.text;
      const tag = line.direction ? ` [${line.direction}]` : "";
      return `${line.character}${tag}: "${line.text}"`;
    })
    .join("  ");
}

function getAudioDuration(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, data) => {
      if (err) return reject(err);
      resolve(data.format.duration ?? 0);
    });
  });
}

async function synthesise(text: string, outputPath: string): Promise<void> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_NARRATOR_VOICE_ID;
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not set");
  if (!voiceId) throw new Error("ELEVENLABS_NARRATOR_VOICE_ID is not set");

  const response = await axios.post(
    `${ELEVENLABS_BASE}/text-to-speech/${voiceId}`,
    {
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    },
    {
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      responseType: "arraybuffer",
    },
  );

  fs.writeFileSync(outputPath, Buffer.from(response.data as ArrayBuffer));
}

export async function generateAllAudio(
  episode: Episode,
  audioDir: string,
): Promise<SceneAudio[]> {
  fs.mkdirSync(audioDir, { recursive: true });

  const results: SceneAudio[] = [];

  for (const scene of episode.scenes) {
    const narration = buildNarration(scene);
    const mergedAudioPath = path.join(audioDir, `${scene.id}.mp3`);

    console.log(`      Synthesising: ${scene.label}`);
    await synthesise(narration, mergedAudioPath);

    const totalDuration = await getAudioDuration(mergedAudioPath);

    const audioLines: AudioLine[] = scene.lines.map((line, i) => ({
      sceneId: scene.id,
      lineIndex: i,
      character: line.character,
      text: line.text,
      audioPath: mergedAudioPath,
    }));

    results.push({ scene, audioLines, mergedAudioPath, totalDuration });
  }

  return results;
}
