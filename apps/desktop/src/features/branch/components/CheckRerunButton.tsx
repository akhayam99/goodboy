import { RotateCcw } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, Tooltip } from '@goodboy/ui';
import type { CheckRerun } from '../hooks/useCheckRerun';

type Props = {
  readonly checkName: string;
  readonly rerun: CheckRerun;
};

export const CheckRerunButton = ({ checkName, rerun }: Props) => {
  if (!rerun.canRun) {
    return null;
  }
  if (rerun.phase === 'asked') {
    return (
      <span role="status" className="shrink-0 text-meta text-muted-foreground">
        Runs again
      </span>
    );
  }
  return (
    <Tooltip content="Runs every failed job of this workflow again on GitHub">
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Run ${checkName} again`}
        isBusy={rerun.phase === 'asking'}
        busyLabel="Asking"
        onClick={rerun.run}
      >
        <RotateCcw size={ICON_SIZE.row} aria-hidden />
        Run again
      </Button>
    </Tooltip>
  );
};
