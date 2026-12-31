import { useState } from 'react';
import { FoldLine } from '@goodboy/ui';
import type { BrowserStep } from '@goodboy/types';
import { formatInteger } from '../../../../shared/utils/formatInteger';
import type { BrowserLend } from '../../../../store/slices/browser-lend/types';
import { BrowserStepAsk } from '../../../browser/BrowserStepAsk';
import { stepFoldOf } from '../stepFoldOf';
import { stepRowsOf } from '../stepRowsOf';
import { BrowserStepLine } from './BrowserStepLine';
import { BrowserStepRow } from './BrowserStepRow';

type Props = {
  readonly steps: ReadonlyArray<BrowserStep>;
  readonly lend: BrowserLend | null;
};

const SHOWN_STEPS = 5;

const LIST = 'flex min-w-0 flex-col gap-1';

export const BrowserStepList = ({ steps, lend }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const ask = lend?.ask ?? null;
  const rows = stepRowsOf({ steps, now: ask === null ? (lend?.now ?? null) : null });
  const { older, olderFailed, hiddenCount, recent } = stepFoldOf({
    rows,
    shownCount: ask === null ? SHOWN_STEPS : SHOWN_STEPS - 1,
  });
  const shown = isOpen && hiddenCount > 0 ? recent : [...olderFailed, ...recent];
  return (
    <div data-browser-steps="list" className={LIST}>
      {hiddenCount === 0 ? null : (
        <FoldLine
          look="row"
          glyph={null}
          isOpen={isOpen}
          isBodyFlush
          onSelect={() => setIsOpen((wasOpen) => !wasOpen)}
          body={
            <ol aria-label="Earlier steps" className={LIST}>
              {older.map((row) => (
                <BrowserStepRow key={row.key} row={row} />
              ))}
            </ol>
          }
        >
          {`${formatInteger(hiddenCount)} earlier ${hiddenCount === 1 ? 'step' : 'steps'}`}
        </FoldLine>
      )}
      <ol aria-label="Steps in the browser" className={LIST}>
        {shown.map((row) => (
          <BrowserStepRow key={row.key} row={row} />
        ))}
        {lend === null || ask === null ? null : (
          <BrowserStepLine key={ask.id} tone="warning" isPresent>
            <BrowserStepAsk lend={lend} ask={ask} />
          </BrowserStepLine>
        )}
      </ol>
    </div>
  );
};
