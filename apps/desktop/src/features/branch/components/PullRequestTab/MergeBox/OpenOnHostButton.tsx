import { Button } from '@goodboy/ui';
import type { ResolvedAction } from '../../../../actions/types';

const OPEN_ID = 'pullRequest.openOnGithub';

type TriggerParams = {
  readonly actionId: string;
};

export type HostControls = {
  readonly actions: ReadonlyArray<Pick<ResolvedAction, 'id' | 'label' | 'blockedReason'>>;
  readonly trigger: (params: TriggerParams) => void;
};

type Props = {
  readonly controls: HostControls;
};

export const OpenOnHostButton = ({ controls }: Props) => {
  const action = controls.actions.find(({ id }) => id === OPEN_ID);
  return action === undefined ? null : (
    <Button
      size="sm"
      variant="secondary"
      disabled={action.blockedReason !== null}
      onClick={() => controls.trigger({ actionId: OPEN_ID })}
    >
      {action.label}
    </Button>
  );
};
