import { useState } from 'react';
import { FoldLine } from '@goodboy/ui';
import { BrowserStepAsk } from '../../../browser/BrowserStepAsk';
import { THINKING_PHRASE } from '../../../chat/utils/livePhraseOf';
import type { AgentBrowser } from '../../hooks/useAgentBrowser';
import { earlierStepsTextOf } from '../earlierStepsTextOf';
import { stepFoldOf } from '../stepFoldOf';
import { stepRowsOf } from '../stepRowsOf';
import { BrowserStepLine } from './BrowserStepLine';
import { BrowserStepRow } from './BrowserStepRow';

type Props = {
  readonly browser: AgentBrowser;
};

const SHOWN_STEPS = 5;

const LIST = 'flex min-w-0 flex-col gap-1';

export const BrowserStepList = ({ browser }: Props) => {
  const { steps, lend, isOver, isThinking } = browser;
  const [isOpen, setIsOpen] = useState(false);
  const ask = lend?.ask ?? null;
  const rows = stepRowsOf({ steps, now: ask === null ? (lend?.now ?? null) : null });
  const lastCount = ask === null && !isThinking ? SHOWN_STEPS : SHOWN_STEPS - 1;
  const { older, lastFailed, hiddenCount, hiddenFailedCount, olderFailedCount, recent } =
    stepFoldOf({
      rows,
      shownCount: isOver ? rows.length : lastCount,
    });
  const isFolded = hiddenCount > 0;
  const shown = lastFailed === null || (isOpen && isFolded) ? recent : [lastFailed, ...recent];
  return (
    <div data-browser-steps="list" className={LIST}>
      {isFolded ? (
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
          {earlierStepsTextOf({
            count: isOpen ? older.length : hiddenCount,
            failedCount: isOpen ? olderFailedCount : hiddenFailedCount,
          })}
        </FoldLine>
      ) : null}
      <ol aria-label="Steps in the browser" className={LIST}>
        {shown.map((row) => (
          <BrowserStepRow key={row.key} row={row} />
        ))}
        {isThinking ? (
          <BrowserStepLine tone="info" isPresent>
            {THINKING_PHRASE}
          </BrowserStepLine>
        ) : null}
        {lend === null || ask === null ? null : (
          <BrowserStepLine key={ask.id} tone="warning" isPresent>
            <BrowserStepAsk lend={lend} ask={ask} />
          </BrowserStepLine>
        )}
      </ol>
    </div>
  );
};
