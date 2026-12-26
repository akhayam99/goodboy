import type { SessionId } from '@goodboy/types';
import { DecisionAsk, DecisionCommand } from '../../decisions/decisionSurfaces';
import type { AskBar } from '../chat/askBarOf';
import { useAnswerAsk } from '../chat/hooks/useAnswerAsk';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly bar: AskBar;
};

export const LeadGrant = ({ id, sessionId, bar }: Props) => {
  const model = useAnswerAsk({ sessionId });
  const isBusy = model.busyId === bar.askId;
  return (
    <DecisionAsk
      id={id}
      asker={bar.asker}
      question={bar.title}
      short={bar.short}
      detail={bar.detail}
      main={{
        label: bar.allowLabel,
        verb: bar.verb,
        busyLabel: 'Sending',
        isBusy,
        isDisabled: model.busyId !== null,
      }}
      quiet={[
        {
          label: bar.declineLabel,
          isNo: true,
          isDisabled: model.busyId !== null,
          onSelect: () => void model.answer({ askId: bar.askId, answer: 'decline' }),
        },
      ]}
      isKeyAllowed={bar.isKeyAllowed}
      error={model.failure?.askId === bar.askId ? model.failure.message : null}
      onAnswer={() => void model.answer({ askId: bar.askId, answer: 'allow' })}
    >
      {bar.code === null ? null : <DecisionCommand command={bar.code} />}
    </DecisionAsk>
  );
};
