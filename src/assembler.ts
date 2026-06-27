import ffmpeg from "fluent-ffmpeg";
import fs from "fs";
import path from "path";
import type { SceneVideo } from "./types.js";

const OUTPUT_WIDTH = 1080;
const OUTPUT_HEIGHT = 1920;

function syncVideoAudio(
  videoPath: string,
  audioPath: string,
  outputPath: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(videoPath)
      .input(audioPath)
      .complexFilter([
        // scale to 9:16, pad with black bars if aspect differs
        `[0:v]scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:force_original_aspect_ratio=decrease,` +
          `pad=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:(ow-iw)/2:(oh-ih)/2:black[v]`,
      ])
      .outputOptions([
        "-map [v]",
        "-map 1:a",
        "-c:v libx264",
        "-preset fast",
        "-crf 23",
        "-c:a aac",
        "-b:a 192k",
        "-shortest",
        "-pix_fmt yuv420p",
        "-movflags +faststart",
      ])
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err: Error) => reject(err))
      .run();
  });
}

function concatVideos(inputPaths: string[], outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const listPath = `${outputPath}.concat.txt`;
    const listContent = inputPaths.map((p) => `file '${p}'`).join("\n");
    fs.writeFileSync(listPath, listContent, "utf-8");

    ffmpeg()
      .input(listPath)
      .inputOptions(["-f concat", "-safe 0"])
      .outputOptions([
        "-c copy",
        "-movflags +faststart",
      ])
      .output(outputPath)
      .on("end", () => {
        fs.unlinkSync(listPath);
        resolve();
      })
      .on("error", (err: Error) => {
        fs.unlinkSync(listPath);
        reject(err);
      })
      .run();
  });
}

export async function assembleEpisode(
  sceneVideos: SceneVideo[],
  workDir: string,
  finalPath: string,
): Promise<void> {
  const assembledDir = path.join(workDir, "assembled");
  fs.mkdirSync(assembledDir, { recursive: true });

  // Sync each scene's raw video clip with its merged narration audio
  for (const sceneVideo of sceneVideos) {
    const { scene } = sceneVideo.sceneAudio;
    const assembledPath = path.join(assembledDir, `${scene.id}.mp4`);

    console.log(`      Syncing: ${scene.label}`);
    await syncVideoAudio(
      sceneVideo.videoClipPath,
      sceneVideo.sceneAudio.mergedAudioPath,
      assembledPath,
    );

    sceneVideo.assembledPath = assembledPath;
  }

  // Concat all synced clips into the final episode file
  const assembledPaths = sceneVideos.map((v) => v.assembledPath);
  await concatVideos(assembledPaths, finalPath);
}
