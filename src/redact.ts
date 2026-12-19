const MASK = '[REDACTED]';

const SECRET_PATTERNS: readonly RegExp[] = [
  /\bsk-(?:proj-|svcacct-|ant-)?[A-Za-z0-9_-]{16,}(?![\w-])/g,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{12,}\b/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\bAIza[A-Za-z0-9_-]{35}(?![\w-])/g,
  /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+(?![\w-])/g,
];

function removePrivate(text: string): string {
  const tags = /(?:<|&lt;)\s*(\/?)private\s*(?:>|&gt;)/gi;
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (const match of text.matchAll(tags)) {
    if (!match[1]) {
      if (depth === 0) parts.push(text.slice(start, match.index));
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) start = match.index + match[0].length;
    }
  }
  if (depth === 0) parts.push(text.slice(start));
  return parts.join('');
}

function removePem(text: string): string {
  const begin = /-----BEGIN ((?:[A-Z0-9]+ )*PRIVATE KEY)-----/g;
  const parts: string[] = [];
  let start = 0;
  for (let match = begin.exec(text); match; match = begin.exec(text)) {
    parts.push(text.slice(start, match.index), MASK);
    const endMarker = `-----END ${match[1]}-----`;
    const end = text.indexOf(endMarker, begin.lastIndex);
    if (end < 0) return parts.join('');
    start = end + endMarker.length;
    begin.lastIndex = start;
  }
  parts.push(text.slice(start));
  return parts.join('');
}

const FIELD = /(?:[a-z][a-z0-9]*_)*(?:password|passwd|pwd|token|secret|secret(?:[-_]?access)?[-_]?key|api[-_]?key|access[-_]?token|refresh[-_]?token|client[-_]?secret)/;
const VALUE = /\[REDACTED\]|"(?:\\[\s\S]|[^"\\])*(?:"|\\?$)|'(?:\\[\s\S]|[^'\\])*(?:'|\\?$)|[^\s"',;\]}&<>]+/;
const ASSIGNMENT = new RegExp(String.raw`(["']?\b${FIELD.source}\b["']?[ \t]*[:=][ \t]*)(${VALUE.source})`, 'gi');

export function redact(text: string): string {
  let result = removePem(removePrivate(text));
  result = result.replace(/\b([a-z][a-z0-9+.-]{0,30}:\/\/)[^\s/@]+@/gi, `$1${MASK}@`);
  result = result.replace(/\b(Bearer)([ \t]+)[A-Za-z0-9._~+\/-]+=*/gi, `$1$2${MASK}`);
  result = result.replace(/\b(Basic)([ \t]+)([A-Za-z0-9+/]+={0,2})/gi,
    (match, scheme: string, space: string, value: string) =>
      Buffer.from(value, 'base64').toString('utf8').includes(':') ? `${scheme}${space}${MASK}` : match);
  result = result.replace(ASSIGNMENT, (_, prefix: string, value: string) => {
    const quote = value[0] === '"' || value[0] === "'" ? value[0] : '';
    const close = quote && value.length > 1 && value.endsWith(quote) ? quote : '';
    return `${prefix}${quote}${MASK}${close}`;
  });
  for (const pattern of SECRET_PATTERNS) result = result.replace(pattern, MASK);
  return result;
}
