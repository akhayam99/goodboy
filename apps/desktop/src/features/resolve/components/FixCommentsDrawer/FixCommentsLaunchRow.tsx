import { Button, FormActions } from '@goodboy/ui';
import { FIX_COMMENTS_LABEL, startFixLabel } from './fixCommentsCopy';
import type { FixLaunch } from './useFixLaunch';

type Props = {
  readonly count: number;
  readonly launch: FixLaunch;
};

export const FixCommentsLaunchRow = ({ count, launch }: Props) => {
  const { blockedReason, isStarting, error } = launch;
  const isHeld = count === 0 || isStarting || blockedReason !== null;
  const reason = blockedReason ?? (count === 0 ? FIX_COMMENTS_LABEL.nothingSelected : null);
  return (
    <FormActions error={error} reason={reason}>
      <Button
        size="sm"
        variant="primary"
        data-demo-anchor="resolve-start"
        isBusy={isStarting}
        disabled={isHeld}
        onClick={() => void launch.start()}
      >
        {startFixLabel({ count })}
      </Button>
    </FormActions>
  );
};
