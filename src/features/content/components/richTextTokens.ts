/**
 * Tokenizer of the content `RichText` strings: `**…**` is bold; e-mail addresses and http(s) URLs are links.
 * The link rule is the legacy privacy page's (`tokenizeLinks`): sentence punctuation after an address
 * («écrivez à support@cardnd.com.») stays text, so the `mailto:` resolves.
 */
export type RichToken =
  | { kind: 'text'; text: string; bold: boolean }
  | { kind: 'url' | 'email'; value: string; bold: boolean };

const URL_OR_EMAIL = /(https?:\/\/[^\s,;)]+|[\w.+-]+@[\w-]+\.[\w.-]+)/g;

function links(text: string, bold: boolean): RichToken[] {
  const out: RichToken[] = [];
  for (const part of text.split(URL_OR_EMAIL)) {
    if (!part) continue;
    const isUrl = /^https?:\/\//.test(part);
    const isEmail = !isUrl && part.includes('@') && !part.startsWith('@');
    if (!isUrl && !isEmail) {
      out.push({ kind: 'text', text: part, bold });
      continue;
    }
    const trailing = /[.,;:]+$/.exec(part)?.[0] ?? '';
    out.push({ kind: isUrl ? 'url' : 'email', value: trailing ? part.slice(0, -trailing.length) : part, bold });
    if (trailing) out.push({ kind: 'text', text: trailing, bold });
  }
  return out;
}

export function tokenizeRich(text: string): RichToken[] {
  // Odd pieces are inside `**…**`.
  return text.split('**').flatMap((piece, i) => (piece ? links(piece, i % 2 === 1) : []));
}

/** The plain text of a rich string (JSON-LD, tests). */
export const plainText = (text: string) => text.replaceAll('**', '');
