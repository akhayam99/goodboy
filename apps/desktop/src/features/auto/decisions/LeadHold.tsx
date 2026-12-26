import type { Agent, SessionId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import type { HoldCard } from '../chat/holdCardOf';
import { useHoldActions } from '../chat/hooks/useHoldActions';
import type { AutoTreeActions } from '../chat/useAutoTreeActions';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly rootAgent: Agent;
  readonly card: HoldCard;
  readonly actions: AutoTreeActions;
};

export const LeadHold = ({ id, sessionId, view, rootAgent, card, actions }: Props) => {
  const model = useHoldActions({
    sessionId,
    rootAgent,
    suggestionId: card.suggestionId,
    workflowName: card.workflowName,
    holdKey: `${view.tree.id}:${view.tree.phaseRev}`,
  });
  const isStopping = actions.stoppingTreeId === view.tree.id;
  const isBusy = model.busy !== null || isStopping;
  const isSwitch = card.switchLabel !== null;
  const continueAct = {
    label: card.continueLabel,
    isBusy: model.busy === 'continue',
    isDisabled: isBusy,
    onSelect: () => void model.continueRun(),
  };
  return (
    <DecisionAsk
      id={id}
      asker={card.title}
      question={`${card.switchLabel ?? card.continueLabel}?`}
      short="The run is on hold"
      detail={
        <>
          <p>{card.reason}</p>
          {card.carryLine === null ? null : <p>{card.carryLine}</p>}
        </>
      }
      main={{
        label: card.switchLabel ?? card.continueLabel,
        busyLabel: isSwitch ? 'Switching' : 'Continuing',
        isBusy: model.busy === (isSwitch ? 'switch' : 'continue'),
        isDisabled: isBusy,
      }}
      quiet={[
        ...(isSwitch ? [continueAct] : []),
        {
          label: card.stopLabel,
          isNo: true,
          isBusy: isStopping,
          isDisabled: isBusy,
          onSelect: () => void actions.stop({ view }),
        },
      ]}
      isKeyAllowed
      onAnswer={() => void (isSwitch ? model.switchRun() : model.continueRun())}
    />
  );
};
