import type { BrowserAsk } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { fullHostOf } from '../../browser/fullHostOf';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import { ALONE_ASKERS, RESTARTED, actNoteOf } from '../chat/browserStartWords';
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
  const { aloneBy } = model;
  const proposer = ask.isRestarted ? RESTARTED : 'The Lead proposes';
  return (
    <DecisionAsk
      id={id}
      asker={aloneBy === null ? proposer : ALONE_ASKERS[aloneBy]}
      tone={aloneBy === null ? 'warning' : 'info'}
      question={aloneBy === null ? `Open ${host}?` : `Opening ${host}`}
      short={aloneBy === null ? 'A site waits for you' : `Opening ${host}`}
      detail={<ProposalText words={action.words} note={actNoteOf({ cover: ask.cover })} />}
      main={
        model.label === null || aloneBy !== null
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
