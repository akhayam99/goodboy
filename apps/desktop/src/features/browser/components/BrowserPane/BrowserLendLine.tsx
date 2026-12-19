import { agentPlace, useAppStore } from '../../../../store';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { DISMISS, LEND_AGAIN, OPEN_LEAD, TAKE_BACK, lendLineOf } from '../../lendWords';
import { BrowserLendVerb as Verb } from './BrowserLendVerb';
import type { BrowserPaneModel } from '../../types';

type Props = {
  readonly model: BrowserPaneModel;
};

export const BrowserLendLine = ({ model }: Props) => {
  const lend = model.lends.shown;
  const tab = model.shown?.tab;
  const leadId = useAppStore((state) =>
    lend === null ? null : (state.autoTreeViews[lend.sessionId]?.[0]?.tree.rootAgentId ?? null),
  );
  if (lend === null || tab === undefined) {
    return null;
  }
  const text = lendLineOf({
    lend,
    timeText: lend.lastRead === null ? '' : formatClock({ at: lend.lastRead.at }),
  });
  return (
    <div data-browser-lend={lend.state} className="flex items-center gap-tight px-inset">
      <p role="status" className="min-w-0 flex-1 text-meta text-muted-foreground">
        {text}
      </p>
      {lend.state === 'ended' ? (
        <>
          {model.lends.canLendShown ? (
            <Verb
              label={LEND_AGAIN}
              variant="secondary"
              onClick={() => model.lends.lend({ tab })}
            />
          ) : null}
          <Verb label={DISMISS} variant="quiet" onClick={model.lends.dismiss} />
        </>
      ) : (
        <>
          {lend.lastRead !== null && leadId !== null ? (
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
            variant="secondary"
            onClick={() => model.lends.takeBack({ tab })}
          />
        </>
      )}
    </div>
  );
};
