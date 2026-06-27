import TelegramBot from "node-telegram-bot-api";
import type { Episode, ApprovalDecision } from "./types.js";

const APPROVAL_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

function htmlEscape(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function requestApproval(
  episode: Episode,
): Promise<ApprovalDecision> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  if (!chatId) throw new Error("TELEGRAM_CHAT_ID is not set");

  const bot = new TelegramBot(token, { polling: true });

  const sceneList = episode.scenes
    .map((s, i) => `${i + 1}. ${htmlEscape(s.label)}`)
    .join("\n");

  const message = [
    `🎬 <b>Madam Koikoi — Episode ${episode.number}</b>`,
    `<i>"${htmlEscape(episode.title)}"</i>`,
    ``,
    htmlEscape(episode.description),
    ``,
    `<b>Scenes (${episode.scenes.length}):</b>`,
    sceneList,
    ``,
    `Approve to start generation or reject to stop.`,
  ].join("\n");

  await bot.sendMessage(chatId, message, {
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          { text: "✅ Approve", callback_data: "approve" },
          { text: "❌ Reject", callback_data: "reject" },
        ],
      ],
    },
  });

  return new Promise<ApprovalDecision>((resolve, reject) => {
    const timer = setTimeout(() => {
      bot.stopPolling();
      reject(new Error("Telegram approval timed out after 30 minutes"));
    }, APPROVAL_TIMEOUT_MS);

    bot.on("callback_query", (query) => {
      if (query.data !== "approve" && query.data !== "reject") return;
      if (String(query.message?.chat.id) !== String(chatId)) return;

      bot
        .answerCallbackQuery(query.id, {
          text: query.data === "approve" ? "✅ Approved!" : "❌ Rejected.",
        })
        .finally(() => {
          clearTimeout(timer);
          bot.stopPolling();
          resolve(query.data as ApprovalDecision);
        });
    });
  });
}
