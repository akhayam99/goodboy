import type { SessionId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import { useMergedHoldActions } from '../chat/hooks/useMergedHoldActions';
import type { AutoTreeActions } from '../chat/useAutoTreeActions';
import { MERGED_HOLD_WORDS } from '../mergedHoldWords';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly endedAs: 'merged' | 'closed';
  readonly actions: AutoTreeActions;
};

const NEW_RUN = 'new';
const HERE = 'here';

export const LeadMerged = ({ id, sessionId, view, endedAs, actions }: Props) => {
  const model = useMergedHoldActions({ sessionId, view, actions });
  return (
    <DecisionAsk
      id={id}
      asker="Your message waits"
      question={`${MERGED_HOLD_WORDS[endedAs]} Where should the work go?`}
      short="Your message waits"
      choices={[
        ...(model.canStartNewLead ? [{ value: NEW_RUN, label: 'A new run, on a new branch' }] : []),
        { value: HERE, label: 'Continue here' },
      ]}
      preset={model.canStartNewLead ? NEW_RUN : HERE}
      main={{
        label: 'Continue',
        busyLabel: model.busy === 'start' ? 'Starting' : 'Sending',
        isBusy: model.busy !== null,
        isDisabled: false,
      }}
      isKeyAllowed
      onAnswer={({ value }) =>
        void (value === NEW_RUN ? model.startNewLead() : model.continueHere())
      }
    />
  );
};
