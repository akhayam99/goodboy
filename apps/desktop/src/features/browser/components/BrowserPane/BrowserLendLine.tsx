import type { BrowserTab } from '../../../../store/slices/browser/types';
import { TAKE_BACK, askVerbsOf, lendLineOf } from '../../lendWords';
import type { BrowserLendFacts } from '../../types';
import { BrowserLendAskDetails } from './BrowserLendAskDetails';
import { BrowserLendVerb as Verb } from './BrowserLendVerb';

type Props = {
  readonly lends: BrowserLendFacts;
  readonly tab: BrowserTab | undefined;
};

export const BrowserLendLine = ({ lends, tab }: Props) => {
  const lend = lends.shown;
  if (lend === null || tab === undefined) {
    return null;
  }
  const { ask } = lend;
  const verbs = ask === null ? null : askVerbsOf({ kind: ask.kind });
  return (
    <div data-browser-lend="" className="flex min-w-0 flex-col gap-tight px-inset">
      <div className="flex items-center gap-tight">
        <p
          role="status"
          className={
            ask === null
              ? 'min-w-0 flex-1 text-meta text-muted-foreground'
              : 'min-w-0 flex-1 text-body text-foreground'
          }
        >
          {lendLineOf({ lend, worker: lends.shownWorker })}
        </p>
        {ask !== null && verbs !== null ? (
          <>
            <Verb
              label={verbs.allow}
              variant="primary"
              onClick={() => lends.answer({ tab, askId: ask.id, isAllowed: true })}
            />
            <Verb
              label={verbs.deny}
              variant="secondary"
              onClick={() => lends.answer({ tab, askId: ask.id, isAllowed: false })}
            />
          </>
        ) : null}
        <Verb
          label={TAKE_BACK}
          variant={ask === null ? 'secondary' : 'quiet'}
          onClick={() => lends.takeBack({ tab })}
        />
      </div>
      {ask === null ? null : <BrowserLendAskDetails ask={ask} />}
    </div>
  );
};
