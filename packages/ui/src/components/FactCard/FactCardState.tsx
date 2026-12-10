import type { ReactNode } from 'react';

type Props = {
  readonly glyph: ReactNode;
  readonly words: ReactNode;
  readonly isGlyphTrailing?: boolean;
};

export const FactCardState = ({ glyph, words, isGlyphTrailing = false }: Props) => {
  const mark = <span className="flex size-4 shrink-0 items-center justify-center">{glyph}</span>;
  return (
    <div className="flex items-center gap-2 text-meta text-muted-foreground">
      {isGlyphTrailing ? null : mark}
      <span className="min-w-0 truncate">{words}</span>
      {isGlyphTrailing ? mark : null}
    </div>
  );
};
