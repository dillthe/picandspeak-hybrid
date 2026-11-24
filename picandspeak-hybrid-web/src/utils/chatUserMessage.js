/**
 * User-facing chat bubble text after send.
 * Composer may still show an image preview; chat history is text-only.
 *
 * @param {{ prompt?: string|null, hasImage?: boolean }} args
 * @returns {string}
 */
export function buildChatUserMessage({ prompt, hasImage = false } = {}) {
  const trimmed = typeof prompt === 'string' ? prompt.trim() : '';
  if (hasImage) {
    return trimmed
      ? `Describe this picture with ${trimmed}`
      : 'Describe this picture';
  }
  return trimmed || 'Describe this picture';
}
