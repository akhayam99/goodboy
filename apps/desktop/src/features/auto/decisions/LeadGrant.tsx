import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mountChangesPlaceOf } from '../../branch/mountChangesPlaceOf';
import { useRunPlace } from '../../../store/hooks/useRunPlace';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import { textToReadOf, useCommandReading } from '../../permissions/commandReading';
import { CommandToAllow } from '../../permissions/permissionSurfaces';
import type { AskBar } from '../chat/askBarOf';
import { useAnswerAsk } from '../chat/hooks/useAnswerAsk';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly bar: AskBar;
};

const ALLOW_MARKED = 'Allow it as shown';

const READ_THE_CHANGES = 'Read the changes';

export const LeadGrant = ({ id, sessionId, bar }: Props) => {
  const model = useAnswerAsk({ sessionId });
  const navigate = useAppStore((state) => state.navigate);
  const { changesMountId } = bar;
  const isBusy = model.busyId === bar.askId;
  const spot = useRunPlace({ sessionId, agentId: bar.agentId });
  const request = useMemo(() => textToReadOf({ text: bar.code }), [bar.code]);
  const reading = useCommandReading({ id: bar.askId, request, place: spot?.place ?? null });
  return (
    <DecisionAsk
      id={id}
      asker={bar.asker}
      question={bar.title}
      short={bar.short}
      detail={bar.detail}
      status={reading.note}
      main={
        reading.isWhole
          ? {
              label: reading.hasUnseen ? ALLOW_MARKED : bar.allowLabel,
              verb: bar.verb,
              busyLabel: 'Sending',
              isBusy,
              isDisabled: model.busyId !== null || reading.isSettling,
              isGray: reading.hasUnseen,
            }
          : null
      }
      quiet={[
        ...(reading.showAllLabel === null
          ? []
          : [{ label: reading.showAllLabel, isFilled: true, onSelect: reading.showAll }]),
        {
          label: bar.declineLabel,
          isNo: true,
          isDisabled: model.busyId !== null,
          onSelect: () => void model.answer({ askId: bar.askId, answer: 'decline' }),
        },
        ...(changesMountId === null
          ? []
          : [
              {
                label: READ_THE_CHANGES,
                verb: 'open',
                onSelect: () =>
                  navigate({
                    to: mountChangesPlaceOf({
                      state: useAppStore.getState(),
                      sessionId,
                      mountId: changesMountId,
                    }),
                  }),
              },
            ]),
      ]}
      isKeyAllowed={bar.isKeyAllowed && reading.isKeyAllowed}
      error={model.failure?.askId === bar.askId ? model.failure.message : null}
      onAnswer={() => void model.answer({ askId: bar.askId, answer: 'allow' })}
    >
      <CommandToAllow reading={reading} />
    </DecisionAsk>
  );
};
