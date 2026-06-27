// ─── Characters ────────────────────────────────────────────────────────────────

export type CharacterName =
  | "NARRATOR"
  | "CHISOM"
  | "EMEKA"
  | "BLESSING"
  | "MRS_OKONKWO"
  | "MR_TUNDE"
  | "FUNMI"
  | "SHADE"
  | "KEMI"
  | "OTHER";

// ─── Script Structure ───────────────────────────────────────────────────────────

export interface DialogueLine {
  character: CharacterName;
  text: string;
  direction?: string; // e.g. "barely audible", "without looking up"
}

export interface Scene {
  id: string; // e.g. "cold_open_01"
  label: string; // human readable e.g. "Bus arrives at school"
  videoPrompt: string; // prompt sent to WAN 2.2 for cartoon video
  lines: DialogueLine[]; // narrator + dialogue in order
  durationHint?: number; // rough seconds — used for video gen
}

export interface Episode {
  number: number;
  title: string;
  description: string;
  scenes: Scene[];
}

// ─── Pipeline Artifacts ─────────────────────────────────────────────────────────

export interface AudioLine {
  sceneId: string;
  lineIndex: number;
  character: CharacterName;
  text: string;
  audioPath: string;
}

export interface SceneAudio {
  scene: Scene;
  audioLines: AudioLine[];
  mergedAudioPath: string; // all lines in scene merged into one mp3
  totalDuration: number; // seconds
}

export interface SceneVideo {
  sceneAudio: SceneAudio;
  videoClipPath: string; // raw cartoon clip from WAN 2.2
  assembledPath: string; // video clip synced with merged audio
}

// ─── Telegram Approval ─────────────────────────────────────────────────────────

export type ApprovalDecision = "approve" | "reject";
