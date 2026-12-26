import { Button } from '@goodboy/ui';
import type { MountActionTarget } from '../../../actions/types';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { actionButtonStateOf } from '../../../actions/actionButtonStateOf';
import { useActionControls } from '../../../actions/useActionControls';

type Props = {
  readonly target: MountActionTarget;
  readonly branch: string;
};

const REOPEN_IDS: ReadonlyArray<string> = ['mount.reopen', 'mount.restoreBranch'];

export const ReopenBranch = ({ target, branch }: Props) => {
  const controls = useActionControls({ target });
  const action = controls.actions.find((candidate) => REOPEN_IDS.includes(candidate.id));
  if (action === undefined) {
    return null;
  }
  const state = actionButtonStateOf({
    controls,
    actionId: action.id,
    label: action.shortLabel,
    pendingLabel: action.pendingLabel,
  });
  return (
    <Button
      size="xs"
      isFlush
      {...actionButtonLookOf({ verb: action.id, variant: 'quiet' })}
      disabled={action.blockedReason !== null}
      isBusy={state.isPending}
      aria-label={`${action.label} ${branch}`}
      onClick={() => controls.trigger({ actionId: action.id })}
    >
      {state.label}
    </Button>
  );
};
