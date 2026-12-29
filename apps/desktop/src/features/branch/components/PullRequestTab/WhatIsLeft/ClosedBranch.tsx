import { Button } from '@goodboy/ui';
import { Folder } from '@goodboy/ui/icons';
import { NAMES } from '../../../../../shared/utils/names';
import type { BranchControls } from '../../../hooks/useBranchControls';
import { LeftRow } from './LeftRow';
import { computerWord } from '../../../../../shared/platform/computerWord';

type Props = {
  readonly controls: Pick<BranchControls, 'diffControls'>;
};

const CLOSE_ID = 'diff.closeBranch';

export const ClosedBranch = ({ controls }: Props) => {
  const { actions, pendingId, trigger } = controls.diffControls;
  const close = actions.find((action) => action.id === CLOSE_ID) ?? null;
  if (close === null) {
    return null;
  }
  return (
    <section aria-label="What is left" className="@container flex min-w-0 flex-col">
      <ul className="flex min-w-0 flex-col rounded-lg border border-border-soft bg-subtle p-1">
        <LeftRow
          icon={Folder}
          title={`The branch is still on this ${computerWord()}`}
          detail={close.blockedReason ?? 'Reopen the pull request, or close the branch here'}
        >
          <Button
            size="sm"
            variant="secondary"
            disabled={close.blockedReason !== null}
            isBusy={pendingId === CLOSE_ID}
            busyLabel={NAMES.closing}
            onClick={() => trigger({ actionId: CLOSE_ID })}
          >
            {NAMES.closeBranch}
          </Button>
        </LeftRow>
      </ul>
    </section>
  );
};
