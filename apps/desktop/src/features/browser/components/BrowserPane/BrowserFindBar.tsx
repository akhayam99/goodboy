import { FindBar, type FindBarKeyParams } from '@goodboy/ui';
import type { FindInPage } from '../../hooks/useFindInPage';
import { findOutcomeText } from '../../findOutcomeText';
import { findStepKey } from '../../../../shared/keyboard/findStepKey';

type Props = {
  readonly find: FindInPage;
};

export const BrowserFindBar = ({ find }: Props) => {
  const handleKeyDown = ({ event }: FindBarKeyParams) => {
    const key = findStepKey({ event: event.nativeEvent });
    if (key === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    find.walk({ isBackwards: key === 'previous' });
  };

  return (
    <div className="flex shrink-0 justify-end px-tight">
      <FindBar
        label="Find in page"
        placeholder="Find in this tab"
        value={find.text}
        summary={findOutcomeText({
          outcome: find.outcome,
          count: find.position.count,
          index: find.position.index,
        })}
        isSummaryMuted={find.outcome === 'missing'}
        isSummaryDanger={find.outcome === 'failed'}
        canStep={find.text !== ''}
        placement="inline"
        focusStep={find.focusStep}
        onChange={({ value }) => find.type({ text: value })}
        onStep={find.walk}
        onClose={find.close}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
};
