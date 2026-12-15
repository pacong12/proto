import type {
  MiniAppButton,
  TelegramClientPort,
  TelegramUpdate,
} from '../application/telegram-bot.service';

const API = 'https://api.telegram.org';

/**
 * Telegram Bot API over HTTPS. The bot token is part of every URL, so errors never include the
 * URL or the token, only Telegram's description.
 */
export class TelegramApiClient implements TelegramClientPort {
  constructor(
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async call<T>(method: string, body: object, timeoutMs = 15_000): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await this.fetchImpl(`${API}/bot${this.token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (e) {
      // Only the error name: a fetch error message can quote the URL, which holds the token. The
      // logs print name and message, never the cause.
      throw new Error(`Telegram ${method} failed: ${(e as Error).name}`, { cause: e });
    } finally {
      clearTimeout(timer);
    }
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: T;
      description?: string;
    } | null;
    if (!res.ok || !json?.ok) {
      throw new Error(`Telegram ${method}: ${json?.description ?? `HTTP ${res.status}`}`);
    }
    return json.result as T;
  }

  async sendMessage(
    chatId: string,
    html: string,
    threadId?: number,
    webApp?: MiniAppButton,
  ): Promise<void> {
    await this.call('sendMessage', {
      chat_id: chatId,
      text: html,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      ...(threadId ? { message_thread_id: threadId } : {}),
      ...(webApp
        ? {
            reply_markup: {
              inline_keyboard: [[{ text: webApp.text, web_app: { url: webApp.url } }]],
            },
          }
        : {}),
    });
  }

  async setMenuButton(button: MiniAppButton): Promise<void> {
    await this.call('setChatMenuButton', {
      menu_button: { type: 'web_app', text: button.text, web_app: { url: button.url } },
    });
  }

  getUpdates(offset: number, timeoutSec: number): Promise<TelegramUpdate[]> {
    return this.call<TelegramUpdate[]>(
      'getUpdates',
      { offset, timeout: timeoutSec, allowed_updates: ['message'] },
      (timeoutSec + 10) * 1000,
    );
  }

  async getChatMemberStatus(chatId: string, userId: number): Promise<string> {
    const member = await this.call<{ status: string }>('getChatMember', {
      chat_id: chatId,
      user_id: userId,
    });
    return member.status;
  }

  async getUsername(): Promise<string | undefined> {
    const me = await this.call<{ username?: string }>('getMe', {});
    return me.username;
  }
}
