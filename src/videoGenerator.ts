import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import type { SceneAudio, SceneVideo } from "./types.js";

const DEFAULT_DURATION = 8;

function generateVideoClip(
  duration: number,
  outputPath: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(
      "ffmpeg",
      [
        "-f", "lavfi",
        "-i", `color=c=black:s=1080x1920:r=30`,
        "-t", String(duration),
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        outputPath,
        "-y",
      ],
      (err) => {
        if (err) reject(err);
        else resolve();
      },
    );
  });
}

export async function generateAllVideoClips(
  sceneAudios: SceneAudio[],
  clipsDir: string,
): Promise<SceneVideo[]> {
  fs.mkdirSync(clipsDir, { recursive: true });

  const results: SceneVideo[] = [];

  for (const sceneAudio of sceneAudios) {
    const { scene } = sceneAudio;
    const duration = scene.durationHint ?? DEFAULT_DURATION;
    const videoClipPath = path.join(clipsDir, `${scene.id}.mp4`);

    console.log(`      Generating clip: ${scene.label} (${duration}s)`);
    await generateVideoClip(duration, videoClipPath);

    results.push({
      sceneAudio,
      videoClipPath,
      assembledPath: "",
    });
  }

  return results;
}
