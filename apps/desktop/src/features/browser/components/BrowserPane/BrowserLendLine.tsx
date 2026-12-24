import { agentPlace, useAppStore } from '../../../../store';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import {
  DISMISS,
  LEND_AGAIN,
  LET_ACT,
  OPEN_LEAD,
  TAKE_BACK,
  askVerbsOf,
  lendLineOf,
} from '../../lendWords';
import type { BrowserLendFacts } from '../../types';
import { BrowserLendAskDetails } from './BrowserLendAskDetails';
import { BrowserLendVerb as Verb } from './BrowserLendVerb';

type Props = {
  readonly lends: BrowserLendFacts;
  readonly tab: BrowserTab | undefined;
};

export const BrowserLendLine = ({ lends, tab }: Props) => {
  const lend = lends.shown;
  const leadId = useAppStore((state) =>
    lend === null ? null : (state.autoTreeViews[lend.sessionId]?.[0]?.tree.rootAgentId ?? null),
  );
  if (lend === null || tab === undefined) {
    return null;
  }
  const ask = lend.state === 'lent' && lend.canAct ? lend.ask : null;
  const verbs = ask === null ? null : askVerbsOf({ kind: ask.kind });
  const hasWork = lend.lastRead !== null || lend.lastAct !== null;
  return (
    <div data-browser-lend={lend.state} className="flex min-w-0 flex-col gap-tight px-inset">
      <div className="flex items-center gap-tight">
        <p
          role="status"
          className={
            ask === null
              ? 'min-w-0 flex-1 text-meta text-muted-foreground'
              : 'min-w-0 flex-1 text-body text-foreground'
          }
        >
          {lendLineOf({ lend })}
        </p>
        {lend.state === 'ended' ? (
          <>
            {lends.canLendShown ? (
              <Verb label={LEND_AGAIN} variant="secondary" onClick={() => lends.lend({ tab })} />
            ) : null}
            <Verb label={DISMISS} variant="quiet" onClick={lends.dismiss} />
          </>
        ) : (
          <>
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
            {!lend.canAct && lend.isActSupported ? (
              <Verb label={LET_ACT} variant="secondary" onClick={() => lends.letAct({ tab })} />
            ) : null}
            {ask === null && hasWork && leadId !== null ? (
              <Verb
                label={OPEN_LEAD}
                variant="quiet"
                onClick={() =>
                  useAppStore
                    .getState()
                    .navigate({ to: agentPlace({ sessionId: lend.sessionId, agentId: leadId }) })
                }
              />
            ) : null}
            <Verb
              label={TAKE_BACK}
              variant={ask === null ? 'secondary' : 'quiet'}
              onClick={() => lends.takeBack({ tab })}
            />
          </>
        )}
      </div>
      {ask === null ? null : <BrowserLendAskDetails ask={ask} />}
    </div>
  );
};
