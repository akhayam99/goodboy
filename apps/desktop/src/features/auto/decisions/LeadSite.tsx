import type { BrowserAsk } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { fullHostOf } from '../../browser/fullHostOf';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import { RESTARTED, SAID_BEFORE } from '../chat/browserStartWords';
import { useBrowserStart } from '../chat/hooks/useBrowserStart';
import type { NextAction } from '../chat/nextActionOf';
import { ProposalText } from './ProposalText';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly action: NextAction;
  readonly ask: BrowserAsk;
};

export const LeadSite = ({ id, sessionId, action, ask }: Props) => {
  const model = useBrowserStart({ sessionId, delegationId: action.delegationId, ask });
  const host = fullHostOf({ url: ask.site });
  const { isAlone } = model;
  const proposer = ask.isRestarted ? RESTARTED : 'The Lead proposes';
  return (
    <DecisionAsk
      id={id}
      asker={isAlone ? SAID_BEFORE : proposer}
      tone={isAlone ? 'info' : 'warning'}
      question={isAlone ? `Opening ${host}` : `Open ${host}?`}
      short={isAlone ? `Opening ${host}` : 'A site waits for you'}
      detail={<ProposalText words={action.words} note={model.note} />}
      main={
        model.label === null || isAlone
          ? null
          : {
              label: model.label,
              busyLabel: model.isReadingAgain ? 'Retrying' : 'Opening',
              isBusy: model.isStarting || model.isReadingAgain,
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
