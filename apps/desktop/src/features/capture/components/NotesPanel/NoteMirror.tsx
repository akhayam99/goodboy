import type { RefObject } from 'react';
import type { TextSpan } from '../../parse/captureParseTypes';

type Props = {
  readonly mirrorRef: RefObject<HTMLDivElement | null>;
  readonly text: string;
  readonly spans: ReadonlyArray<TextSpan>;
};

type Piece = Readonly<{
  text: string;
  isLit: boolean;
  start: number;
}>;

type PiecesParams = Omit<Props, 'mirrorRef'>;

const piecesOf = ({ text, spans }: PiecesParams): ReadonlyArray<Piece> => {
  const pieces: Piece[] = [];
  let from = 0;
  for (const { start, end } of spans) {
    pieces.push({ text: text.slice(from, start), isLit: false, start: from });
    pieces.push({ text: text.slice(start, end), isLit: true, start });
    from = end;
  }
  pieces.push({ text: text.slice(from), isLit: false, start: from });
  return pieces.filter((piece) => piece.text !== '');
};

export const NoteMirror = ({ mirrorRef, text, spans }: Props) => (
  <div
    ref={mirrorRef}
    aria-hidden
    dir="auto"
    data-note-mirror=""
    className="pointer-events-none absolute inset-0 overflow-hidden text-prose whitespace-pre-wrap wrap-anywhere text-transparent"
  >
    {piecesOf({ text, spans }).map((piece) =>
      piece.isLit ? (
        <mark
          key={piece.start}
          className="rounded-sm bg-info-subtle text-transparent ring-1 ring-info-edge"
        >
          {piece.text}
        </mark>
      ) : (
        <span key={piece.start}>{piece.text}</span>
      ),
    )}
    {'\u200b'}
  </div>
);
