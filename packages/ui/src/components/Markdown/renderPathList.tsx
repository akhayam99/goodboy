import type { ReactNode } from 'react';
import { cn } from '../../cn';
import { FoldFrame } from './FoldFrame';
import { FOLDED_ITEM_CLASS } from './foldedItemClass';
import type { PathTails } from './pathTailsOf';
import { renderCellCode } from './renderCellCode';

const FOLD_OVER = 3;

const SHOWN_WHEN_FOLDED = 2;

type Params = {
  readonly paths: ReadonlyArray<string>;
  readonly keyPrefix: string;
  readonly tails: PathTails;
};

export const renderPathList = ({ paths, keyPrefix, tails }: Params): ReactNode => {
  const isFoldable = paths.length > FOLD_OVER;
  const lines = paths.map((path, index) => (
    <span
      key={`${keyPrefix}-p${index}`}
      data-block="path-line"
      className={cn('block', isFoldable && index >= SHOWN_WHEN_FOLDED && FOLDED_ITEM_CLASS)}
    >
      {renderCellCode({ text: path, key: `${keyPrefix}-p${index}-c`, tails })}
    </span>
  ));
  return isFoldable ? (
    <FoldFrame hiddenCount={paths.length - SHOWN_WHEN_FOLDED}>{lines}</FoldFrame>
  ) : (
    lines
  );
};
