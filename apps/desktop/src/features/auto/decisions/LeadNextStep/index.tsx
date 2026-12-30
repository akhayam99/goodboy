import { useEffect, useRef, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { Input } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { DecisionAsk, DecisionLine } from '../../../decisions/decisionSurfaces';
import { ProposalText } from '../ProposalText';
import { useNextAction } from '../../chat/hooks/useNextAction';
import type { NextAction } from '../../chat/nextActionOf';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly action: NextAction;
  readonly untold: string | null;
  readonly onUntold: (content: string | null) => void;
};

const NOT_NOW = 'not-now';
const SHORT = 'The next step waits for you';

export const LeadNextStep = ({ id, sessionId, rootAgentId, action, untold, onUntold }: Props) => {
  const model = useNextAction({ sessionId, rootAgentId, action, untold, onUntold });
  const hintRef = useRef<HTMLInputElement>(null);
  const [isHintOpen, setIsHintOpen] = useState(false);
  const isRetry = model.error !== null;
  const hasHint = isHintOpen || model.hint !== '';

  useEffect(() => {
    if (isHintOpen) {
      hintRef.current?.focus();
    }
  }, [isHintOpen]);

  if (untold !== null) {
    return (
      <DecisionAsk
        id={id}
        asker="The Lead was not told"
        question="Send your answer again?"
        short="Your answer was not sent"
        detail="You declined the step, and the message to the Lead failed."
        main={{
          label: 'Resend answer',
          busyLabel: 'Sending',
          isBusy: model.isBusy,
          isDisabled: false,
        }}
        isKeyAllowed
        error={model.error}
        onAnswer={() => void model.tell()}
      />
    );
  }
  if (model.lostNote !== null) {
    return <DecisionLine id={id} kind="gone" text={action.words.goal} note={model.lostNote} />;
  }
  return (
    <DecisionAsk
      id={id}
      asker="The Lead proposes"
      question="What comes next?"
      short={SHORT}
      detail={<ProposalText words={action.words} />}
      choices={[
        ...action.choices.map((choice, index) => ({
          value: choice.key,
          label: choice.label,
          isRecommended: index === 0,
        })),
        { value: NOT_NOW, label: 'Not now' },
      ]}
      preset="primary"
      noValue={NOT_NOW}
      main={{
        label: isRetry ? NAMES.retry : NAMES.continue,
        busyLabel: isRetry ? 'Retrying' : 'Sending',
        isBusy: model.isBusy,
        isDisabled: false,
      }}
      quiet={
        hasHint
          ? []
          : [
              {
                label: 'Add a hint',
                isDisabled: model.isBusy,
                onSelect: () => setIsHintOpen(true),
              },
            ]
      }
      isKeyAllowed
      error={model.error}
      foot={
        hasHint ? (
          <Input
            ref={hintRef}
            aria-label="Add a hint"
            placeholder="Add a hint"
            value={model.hint}
            disabled={model.isBusy}
            onChange={(event) => model.setHint(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void model.submit();
              }
            }}
          />
        ) : null
      }
      onPick={({ value }) => model.pick(value === null || value === NOT_NOW ? 'primary' : value)}
      onAnswer={({ value }) => void (value === NOT_NOW ? model.notNow() : model.submit())}
    />
  );
};
