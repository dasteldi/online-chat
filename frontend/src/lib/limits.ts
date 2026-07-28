export const MESSAGE_MAX_LENGTH = 1200
export const MESSAGE_MIN_INTERVAL_MS = 800
export const MESSAGE_BURST_LIMIT = 5
export const MESSAGE_BURST_WINDOW_MS = 10_000

export function validateOutgoingMessage(
  text: string,
  sentAt: number[],
  now = Date.now(),
): { ok: true; cleanText: string } | { ok: false; reason: string } {
  const cleanText = text.trim()

  if (!cleanText) {
    return { ok: false, reason: 'Пустое сообщение.' }
  }

  if (cleanText.length > MESSAGE_MAX_LENGTH) {
    return {
      ok: false,
      reason: `Сообщение длиннее ${MESSAGE_MAX_LENGTH} символов.`,
    }
  }

  const last = sentAt[sentAt.length - 1]
  if (last !== undefined && now - last < MESSAGE_MIN_INTERVAL_MS) {
    return { ok: false, reason: 'Слишком быстро. Подождите чуть-чуть.' }
  }

  const recent = sentAt.filter((ts) => now - ts <= MESSAGE_BURST_WINDOW_MS)
  if (recent.length >= MESSAGE_BURST_LIMIT) {
    return { ok: false, reason: 'Слишком много сообщений. Сбавьте темп.' }
  }

  return { ok: true, cleanText }
}
