import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { usePressed } from '../../../shared/hooks/usePressed';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import type { AutoTreeActions } from '../chat/useAutoTreeActions';

type Props = {
  readonly id: string;
  readonly view: AutoTreeView;
  readonly asker: string;
  readonly question: string;
  readonly short: string;
  readonly reasons: ReadonlyArray<string>;
  readonly label: string;
  readonly actions: AutoTreeActions;
  readonly onAct?: () => void;
};

export const LeadRetry = ({
  id,
  view,
  asker,
  question,
  short,
  reasons,
  label,
  actions,
  onAct,
}: Props) => {
  const { pressedKey, press } = usePressed();
  const failure = actions.failure?.treeId === view.tree.id ? actions.failure : null;
  return (
    <DecisionAsk
      id={id}
      asker={asker}
      question={question}
      short={short}
      detail={reasons.map((reason) => (
        <p key={reason}>{reason}</p>
      ))}
      main={{
        label,
        verb: 'retry',
        busyLabel: 'Retrying',
        isBusy: pressedKey !== null,
        isDisabled: false,
      }}
      isKeyAllowed
      error={failure === null ? null : `${failure.title}. ${failure.message}`}
      onAnswer={onAct ?? (() => void press({ key: 'retry', task: () => actions.retry({ view }) }))}
    />
  );
};
