import "dotenv/config";
import path from "path";
import fs from "fs";
import type { Episode } from "./types.js";
import { requestApproval } from "./telegram.js";
import { generateAllAudio } from "./tts.js";
import { generateAllVideoClips } from "./videoGenerator.js";
import { assembleEpisode } from "./assembler.js";

const EPISODE_SCRIPT = path.resolve("./scripts/episode-01.json");

async function runPipeline(): Promise<void> {
  // ── 1. Load the manually written script ──────────────────────────────────
  const episode = JSON.parse(
    fs.readFileSync(EPISODE_SCRIPT, "utf-8"),
  ) as Episode;

  const jobId = Date.now();
  const workDir = path.resolve(`./assets/jobs/${jobId}`);
  fs.mkdirSync(workDir, { recursive: true });

  console.log(`\n${"━".repeat(60)}`);
  console.log(
    `🎬 Madam Koikoi — Episode ${episode.number}: "${episode.title}"`,
  );
  console.log(`📁 Job dir: ${workDir}`);
  console.log(`${"━".repeat(60)}\n`);

  // ── 2. Telegram approval ──────────────────────────────────────────────────
  console.log("📲 [1/4] Sending script for approval...");
  const decision = await requestApproval(episode);
  if (decision !== "approve") {
    console.log("   ❌ Rejected. Pipeline stopped.\n");
    return;
  }
  console.log("   ✅ Approved!\n");

  // ── 3. Generate audio (ElevenLabs narrator — free tier) ───────────────────
  console.log("🎙️  [2/4] Generating narration audio...");
  const sceneAudios = await generateAllAudio(
    episode,
    path.join(workDir, "audio"),
  );
  console.log(`   ✅ ${sceneAudios.length} scenes processed\n`);

  // ── 4. Generate cartoon video clips (WAN 2.2 via HuggingFace) ────────────
  console.log("🎨 [3/4] Generating cartoon video clips...");
  const sceneVideos = await generateAllVideoClips(
    sceneAudios,
    path.join(workDir, "clips"),
  );
  console.log(`   ✅ ${sceneVideos.length} clips generated\n`);

  // ── 5. Assemble final video ───────────────────────────────────────────────
  console.log("🔧 [4/4] Assembling final video...");
  const finalPath = path.join(workDir, "episode-01.mp4");
  await assembleEpisode(sceneVideos, workDir, finalPath);
  console.log(`   ✅ Done: ${finalPath}\n`);

  console.log(`${"━".repeat(60)}`);
  console.log(`🎉 Episode ready: ${finalPath}`);
  console.log(`${"━".repeat(60)}\n`);
}

runPipeline().catch((err: unknown) => {
  const error = err instanceof Error ? err : new Error(String(err));
  console.error("❌ Fatal:", error.message);
  process.exit(1);
});
