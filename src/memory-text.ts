import { redact } from './redact.js';

const MAX_EVENT_PART_CHARS = 50_000;

export function safeSlice(text: string, limit: number): string {
  let end = Math.min(text.length, limit);
  if (end > 0 && end < text.length) {
    const last = text.charCodeAt(end - 1);
    const next = text.charCodeAt(end);
    if (last >= 0xD800 && last <= 0xDBFF && next >= 0xDC00 && next <= 0xDFFF) end -= 1;
  }
  return text.slice(0, end);
}

export function splitEventText(text: string): Array<{ text: string }> {
  const parts: Array<{ text: string }> = [];
  let remaining = text;
  while (remaining.length > 0) {
    const part = safeSlice(remaining, MAX_EVENT_PART_CHARS);
    parts.push({ text: part });
    remaining = remaining.slice(part.length);
  }
  return parts;
}

// Scan the whole message so private regions can span adjacent text parts.
// Preserve the original boundaries whenever the text is unchanged.
export function redactContent(content: Array<{ text: string }>) {
  const text = content.map(part => part.text).join('');
  const filtered = redact(text);
  if (!filtered.trim()) return [];
  if (filtered !== text) return splitEventText(filtered);
  // Joining "Hello" and "password=..." can hide a word boundary.
  if (content.length > 1) {
    return content.flatMap(part => splitEventText(redact(part.text)));
  }
  return content;
}

export const sensitiveWrite = Object.freeze({ saved: false, reason: 'sensitive' } as const);

export function isSensitive(input: { text?: string; topics?: string[]; attributes?: unknown }): boolean {
  return (input.text !== undefined && redact(input.text) !== input.text)
    || !!input.topics?.some(topic => redact(topic) !== topic)
    || sensitiveData(input.attributes);
}

export function sensitiveData(value: unknown): boolean {
  if (value === undefined) return false;
  const json = JSON.stringify(value);
  return redact(json) !== json;
}
