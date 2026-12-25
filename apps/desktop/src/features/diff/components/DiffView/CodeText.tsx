import type { DiffHunkLine } from '@goodboy/types';
import { tokensForLine, type DiffTokenMap } from '../../hooks/useDiffTokens';
import { lineSpotOf } from '../../lib/findSpotOf';
import type { CharRange } from '../../lib/intraLineRange';
import { WORD_FILL } from '../../lib/lineTone';
import { SyntaxText } from '../SyntaxText';

type Props = {
  readonly line: DiffHunkLine;
  readonly tokens: DiffTokenMap | null;
  readonly mark: CharRange | null;
  readonly isOfChange: boolean;
  readonly isCopy?: boolean;
};

export const CodeText = ({ line, tokens, mark, isOfChange, isCopy = false }: Props) => (
  <span
    data-find-line={isOfChange && !isCopy ? lineSpotOf({ line }) : undefined}
    data-find-skip={isCopy ? '' : undefined}
  >
    <SyntaxText
      text={line.text}
      tokens={tokensForLine(tokens, line)}
      mark={mark}
      markClassName={WORD_FILL[line.kind]}
    />
  </span>
);
