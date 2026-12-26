import type { SessionId } from '@goodboy/types';
import { formatUsd } from '@goodboy/ui';
import { NAMES } from '../../../shared/utils/names';
import { usePressed } from '../../../shared/hooks/usePressed';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import { useLeadBudgetRaise } from '../chat/hooks/useLeadBudgetRaise';
import type { LeadBudgetNotice } from '../chat/leadBudgetNoticeOf';
import { leadBudgetStepsOf } from '../chat/leadBudgetStepsOf';
import { raisedCapTotalOf } from '../chat/raisedCapTotalOf';
import type { AutoTreeActions } from '../chat/useAutoTreeActions';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly notice: LeadBudgetNotice;
  readonly actions: AutoTreeActions;
};

export const LeadLimit = ({ id, sessionId, view, notice, actions }: Props) => {
  const { treeId, capUsd, raiseToUsd, rest } = notice;
  const { error, raise } = useLeadBudgetRaise({ sessionId, treeId, capUsd });
  const { pressedKey, press } = usePressed();
  const totals = [
    raiseToUsd,
    ...leadBudgetStepsOf({ capUsd })
      .map((stepUsd) => raisedCapTotalOf({ capUsd, stepUsd }))
      .filter((totalUsd) => totalUsd > raiseToUsd),
  ];
  const isStopping = actions.stoppingTreeId === treeId;
  return (
    <DecisionAsk
      id={id}
      asker="The run is paused"
      question={`The run reached its limit of ${formatUsd(capUsd)}. Raise it?`}
      short="The run reached its limit"
      detail={rest}
      choices={totals.map((totalUsd) => ({
        value: String(totalUsd),
        label: `To ${formatUsd(totalUsd)}`,
      }))}
      preset={String(raiseToUsd)}
      main={{
        label: 'Raise and continue',
        verb: 'raise limit',
        isBusy: pressedKey !== null,
        isDisabled: isStopping,
      }}
      quiet={[
        {
          label: NAMES.stopRun,
          isNo: true,
          isBusy: isStopping,
          onSelect: () => void actions.stop({ view }),
        },
      ]}
      isKeyAllowed={false}
      error={error}
      onAnswer={({ value }) =>
        void press({ key: 'raise', task: () => raise({ usd: Number(value ?? raiseToUsd) }) })
      }
    />
  );
};
