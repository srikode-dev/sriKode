import { captionFor, blogUrl, jpegUrl } from "./captions.js";
import { PlatformError, readJson } from "./platformError.js";

const api = async (token, method, body) => {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(20000)
  });
  const data = await readJson(res);
  if (!data.ok) {
    const code = data.error_code || res.status;
    throw new PlatformError(`Telegram: ${data.description || `HTTP ${res.status}`}`, { permanent: code === 401 || code === 403 || code === 400, status: code });
  }
  return data.result;
};

/** creds: { botToken, chatId }  chatId is "@channelname" or the numeric id (-100...) */
export const testTelegram = async ({ botToken, chatId }) => {
  if (!botToken || !chatId) throw new PlatformError("Telegram needs the bot token and the channel (e.g. @mychannel).", { permanent: true });
  const bot = await api(botToken, "getMe");
  const chat = await api(botToken, "getChat", { chat_id: chatId });
  const member = await api(botToken, "getChatMember", { chat_id: chatId, user_id: bot.id });
  if (!["administrator", "creator"].includes(member.status) || member.can_post_messages === false) {
    throw new PlatformError(`Add @${bot.username} to "${chat.title}" as an admin with "Post messages" allowed.`, { permanent: true });
  }
  return {
    accountName: chat.title || chatId,
    publicInfo: { chatId: String(chatId), chatTitle: chat.title || "", chatUsername: chat.username || "", botUsername: bot.username }
  };
};

export const postTelegram = async ({ botToken, chatId }, blog, publicInfo = {}) => {
  const caption = captionFor(blog, "telegram");
  const asText = () => api(botToken, "sendMessage", { chat_id: chatId, text: caption, parse_mode: "HTML", link_preview_options: { url: blogUrl(blog) } });
  let msg;
  if (blog.coverImage) {
    try {
      msg = await api(botToken, "sendPhoto", { chat_id: chatId, photo: jpegUrl(blog.coverImage), caption, parse_mode: "HTML" });
    } catch (err) {
      // Telegram couldn't fetch the picture: post the text with a link preview instead
      if (err.status !== 400 || !/photo|file|url|image/i.test(err.message)) throw err;
      msg = await asText();
    }
  } else {
    msg = await asText();
  }
  const username = msg.chat?.username || publicInfo.chatUsername;
  return { postId: String(msg.message_id), postUrl: username ? `https://t.me/${username}/${msg.message_id}` : "" };
};
