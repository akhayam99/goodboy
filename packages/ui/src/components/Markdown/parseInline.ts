import { readHtmlMedia } from './htmlShapes';
import { readStableReference, referenceLabelOf, type StableReference } from './stableReference';

export type InlineNode =
  | { readonly kind: 'text'; readonly value: string }
  | { readonly kind: 'code'; readonly value: string }
  | { readonly kind: 'chip'; readonly tag: string; readonly label: string | null }
  | { readonly kind: 'reference'; readonly reference: StableReference }
  | { readonly kind: 'strong'; readonly children: ReadonlyArray<InlineNode> }
  | { readonly kind: 'em'; readonly children: ReadonlyArray<InlineNode> }
  | { readonly kind: 'del'; readonly children: ReadonlyArray<InlineNode> }
  | { readonly kind: 'link'; readonly url: string; readonly children: ReadonlyArray<InlineNode> }
  | { readonly kind: 'image'; readonly alt: string; readonly url: string }
  | { readonly kind: 'video'; readonly url: string };

type Params = {
  readonly text: string;
  readonly isInLink?: boolean;
};

const CTX_TAG_RE = /^([a-zA-Z][a-zA-Z0-9_-]*)(?::[^\S\n]*([^<>\n]{1,48}?))?[^\S\n]*$/;
const CTX_CODE_RE = /^<<([a-zA-Z][a-zA-Z0-9_-]*)>>$/;
const EM_BOUNDARY_RE = /\s|[(\[{,.!?]/;
const SAFE_LINK_RE = /^https?:/i;
const REFERENCE_INNER_RE = /^[^\]\n]{1,200}$/;
const REFERENCE_OPEN_TAIL_RE = /^\[\[[a-z]*(?::[^\]\n]*)?\]?$/;
const ESCAPABLE_RE = /^[!-/:-@[-`{-~]$/;

const BARE_LINK_START_RE = /^https?:\/\/[^\s<>"'`]/i;
const BARE_LINK_BEFORE_RE = /\s|[(\[{:]/;
const BARE_LINK_STOP_RE = /[\s<>"'`]/;
const BARE_LINK_TRAIL = '.,;:)!?';

type CodeSpanParams = {
  readonly inner: string;
};

const codeSpanValueOf = ({ inner }: CodeSpanParams): string => {
  const isPadded = inner.length > 2 && inner.startsWith(' ') && inner.endsWith(' ');
  return isPadded && inner.trim() !== '' ? inner.slice(1, -1) : inner;
};

type BareLinkParams = {
  readonly text: string;
  readonly index: number;
};

const isBareLinkStart = ({ text, index }: BareLinkParams): boolean => {
  const prev = text[index - 1];
  if (prev !== undefined && !BARE_LINK_BEFORE_RE.test(prev)) {
    return false;
  }
  return BARE_LINK_START_RE.test(text.slice(index, index + 9));
};

const bareLinkEndOf = ({ text, index }: BareLinkParams): number => {
  let end = index;
  while (end < text.length && !BARE_LINK_STOP_RE.test(text[end] ?? ' ')) {
    end++;
  }
  while (end > index && BARE_LINK_TRAIL.includes(text[end - 1] ?? '')) {
    end--;
  }
  return end;
};

export const parseInline = ({ text, isInLink = false }: Params): ReadonlyArray<InlineNode> => {
  const out: InlineNode[] = [];
  let buf = '';
  let i = 0;
  const flush = () => {
    if (buf.length > 0) {
      out.push({ kind: 'text', value: buf });
      buf = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    if (ch === '\\') {
      const next = text[i + 1];
      if (next !== undefined && ESCAPABLE_RE.test(next)) {
        buf += next;
        i += 2;
        continue;
      }
    }

    if (ch === '<' && text[i + 1] === '<') {
      const close = text.indexOf('>>', i + 2);
      if (close > i) {
        const inner = text.slice(i + 2, close);
        const chip = inner.match(CTX_TAG_RE);
        if (chip !== null) {
          flush();
          out.push({ kind: 'chip', tag: chip[1] ?? inner, label: chip[2] ?? null });
          i = close + 2;
          continue;
        }
      }
    }

    if (ch === '<' && text[i + 1] !== '<') {
      const media = readHtmlMedia({ text, index: i });
      if (media !== null) {
        flush();
        out.push(media.node);
        i = media.end;
        continue;
      }
    }

    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i) {
        const inner = text.slice(i + 1, end);
        const ctxMatch = inner.match(CTX_CODE_RE);
        flush();
        if (ctxMatch) {
          out.push({ kind: 'chip', tag: ctxMatch[1]!, label: null });
          i = end + 1;
          continue;
        }
        out.push({ kind: 'code', value: codeSpanValueOf({ inner }) });
        i = end + 1;
        continue;
      }
    }

    if ((ch === '*' || ch === '_') && text[i + 1] === ch) {
      const delim = ch + ch;
      const end = text.indexOf(delim, i + 2);
      if (end > i) {
        flush();
        out.push({ kind: 'strong', children: parseInline({ text: text.slice(i + 2, end) }) });
        i = end + 2;
        continue;
      }
    }

    if (ch === '~' && text[i + 1] === '~') {
      const end = text.indexOf('~~', i + 2);
      if (end > i) {
        flush();
        out.push({ kind: 'del', children: parseInline({ text: text.slice(i + 2, end) }) });
        i = end + 2;
        continue;
      }
    }

    if ((ch === '*' || ch === '_') && text[i + 1] !== ch) {
      const prev = text[i - 1];
      const isWordBoundary = !prev || EM_BOUNDARY_RE.test(prev);
      if (isWordBoundary) {
        const end = text.indexOf(ch, i + 1);
        if (end > i && text[end - 1] !== ch) {
          flush();
          out.push({ kind: 'em', children: parseInline({ text: text.slice(i + 1, end) }) });
          i = end + 1;
          continue;
        }
      }
    }

    if (ch === '!' && text[i + 1] === '[') {
      const closeBracket = text.indexOf(']', i + 2);
      if (closeBracket > i && text[closeBracket + 1] === '(') {
        const closeParen = text.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket) {
          flush();
          out.push({
            kind: 'image',
            alt: text.slice(i + 2, closeBracket),
            url: text.slice(closeBracket + 2, closeParen).trim(),
          });
          i = closeParen + 1;
          continue;
        }
      }
    }

    if (ch === '[' && text[i + 1] === '[') {
      const close = text.indexOf(']]', i + 2);
      if (close === -1 && REFERENCE_OPEN_TAIL_RE.test(text.slice(i))) {
        break;
      }
      const inner = close === -1 ? '' : text.slice(i + 2, close);
      if (close > i && REFERENCE_INNER_RE.test(inner)) {
        const reference = readStableReference({ text: inner });
        const label = referenceLabelOf({ text: inner });
        if (reference !== null) {
          flush();
          out.push({ kind: 'reference', reference });
          i = close + 2;
          continue;
        }
        if (label !== null) {
          buf += label;
          i = close + 2;
          continue;
        }
      }
    }

    if (ch === '[') {
      const closeBracket = text.indexOf(']', i + 1);
      if (closeBracket > i && text[closeBracket + 1] === '(') {
        const closeParen = text.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket) {
          const label = text.slice(i + 1, closeBracket);
          const url = text.slice(closeBracket + 2, closeParen);
          flush();
          out.push(
            SAFE_LINK_RE.test(url)
              ? { kind: 'link', url, children: parseInline({ text: label, isInLink: true }) }
              : { kind: 'text', value: label },
          );
          i = closeParen + 1;
          continue;
        }
      }
    }

    if (ch === 'h' && !isInLink && isBareLinkStart({ text, index: i })) {
      const end = bareLinkEndOf({ text, index: i });
      const url = text.slice(i, end);
      flush();
      out.push({ kind: 'link', url, children: [{ kind: 'text', value: url }] });
      i = end;
      continue;
    }

    buf += ch;
    i++;
  }

  flush();
  return out;
};
