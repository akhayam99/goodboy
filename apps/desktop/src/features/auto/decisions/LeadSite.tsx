import type { BrowserAsk } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { fullHostOf } from '../../browser/fullHostOf';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import { ACT_NOTE, RESTARTED } from '../chat/browserStartWords';
import { useBrowserStart } from '../chat/hooks/useBrowserStart';
import type { NextAction } from '../chat/nextActionOf';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly action: NextAction;
  readonly ask: BrowserAsk;
};

export const LeadSite = ({ id, sessionId, action, ask }: Props) => {
  const model = useBrowserStart({ sessionId, delegationId: action.delegationId, ask });
  return (
    <DecisionAsk
      id={id}
      asker={ask.isRestarted ? RESTARTED : 'The Lead proposes'}
      question={`Open ${fullHostOf({ url: ask.site })}?`}
      short="A site waits for you"
      detail={
        <>
          <p>{action.title}</p>
          <p>{ACT_NOTE}</p>
        </>
      }
      main={
        model.label === null
          ? null
          : {
              label: model.label,
              busyLabel: 'Opening',
              isBusy: model.isStarting,
              isDisabled: false,
            }
      }
      quiet={[
        {
          label: 'Not now',
          isNo: true,
          isBusy: model.isDeclining,
          onSelect: () => void model.decline(),
        },
      ]}
      isKeyAllowed
      status={model.status}
      error={model.error}
      onAnswer={model.start}
    />
  );
};
