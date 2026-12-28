import type { MailText, MailTextSpan } from '@goodboy/types';

type Piece =
  string | { readonly title: string } | { readonly words: string; readonly address: string };

type Params = { readonly pieces: ReadonlyArray<Piece> };

export const spannedTextOf = ({ pieces }: Params): MailText => {
  let text = '';
  const spans: Array<MailTextSpan> = [];
  for (const piece of pieces) {
    const from = text.length;
    if (typeof piece === 'string') {
      text += piece;
      continue;
    }
    if ('title' in piece) {
      text += piece.title;
      spans.push({ kind: 'title', from, to: text.length, end: text.length });
      continue;
    }
    const to = from + piece.words.length;
    const isSame = piece.words === piece.address;
    text += isSame
      ? piece.words
      : `${piece.words}${piece.words === '' ? '' : ' '}(${piece.address})`;
    spans.push({ kind: 'link', from, to, end: text.length });
  }
  return { text, spans, isTextCut: false };
};
