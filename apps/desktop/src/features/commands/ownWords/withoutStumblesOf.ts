import { fillerSpansOf } from './fillerSpansOf';
import { isQuotedAt } from './isQuotedAt';
import { quotedSpansOf } from './quotedSpansOf';

type Params = {
  readonly text: string;
};

const REPEATED =
  /(?<![\p{L}\p{N}_-])(the|an|of|for|with|and|to|il|lo|la|gli|le|un|una|di|del|della|dei|delle|al|alla|nel|nella|con|per|che|e)(?:\s+\1)+(?![\p{L}\p{N}_'\u2019-])/giu;
const AROUND: ReadonlySet<string> = new Set([' ', '\t', ',', '.', '\u2026']);

export const withoutStumblesOf = ({ text }: Params): string => {
  let kept = '';
  let at = 0;
  for (const { from, to } of fillerSpansOf({ text })) {
    let start = from;
    while (start > at && (text[start - 1] === ' ' || text[start - 1] === ',')) {
      start -= 1;
    }
    let end = to;
    while (end < text.length && AROUND.has(text[end] ?? '')) {
      end += 1;
    }
    const isInside = `${kept}${text.slice(at, start)}` !== '' && end < text.length;
    kept += `${text.slice(at, start)}${isInside ? ' ' : ''}`;
    at = end;
  }
  const whole = `${kept}${text.slice(at)}`;
  const quoted = quotedSpansOf({ text: whole });
  return whole.replace(REPEATED, (repeated: string, word: string, index: number) =>
    isQuotedAt({ at: index, quoted }) ? repeated : word,
  );
};
