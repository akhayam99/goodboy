import { useState } from 'react';
import { Trash2 } from '@goodboy/ui/icons';
import { Button, ConfirmPopover, ICON_SIZE } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { NAMES } from '../../../../shared/utils/names';
import { useRemoveWorktrees } from './useRemoveWorktrees';

type Props = {
  readonly sessionId: SessionId;
  readonly mergedMountIds: ReadonlySet<string>;
};

export const MergedBranchesFoot = ({ sessionId, mergedMountIds }: Props) => {
  const removal = useRemoveWorktrees({ sessionId, mergedMountIds });
  const [isConfirming, setIsConfirming] = useState(false);
  const { targets } = removal;
  if (targets.length === 0) {
    return null;
  }
  const size = removal.sizeLabel === null ? '' : ` · ${removal.sizeLabel}`;
  return (
    <ConfirmPopover
      role="danger"
      icon={<Trash2 size={ICON_SIZE.row} aria-hidden />}
      title={
        targets.length === 1
          ? `${NAMES.deleteFolderAndBranch}?`
          : `Delete ${targets.length} folders and branches?`
      }
      description={`${targets.map((target) => target.branch).join(', ')}, each with its folder and never its pull request.`}
      confirmLabel={
        targets.length === 1 ? NAMES.deleteFolderAndBranch : NAMES.deleteFoldersAndBranches
      }
      isOpen={isConfirming}
      anchorClassName="flex min-w-0 items-center"
      onConfirm={() => {
        setIsConfirming(false);
        void removal.run({ mountIds: targets.map((target) => target.mountId) });
      }}
      onCancel={() => setIsConfirming(false)}
      trigger={() => (
        <Button
          size="sm"
          variant="quiet"
          isFlush
          intent="destructive"
          isBusy={removal.isBusy}
          onClick={() => setIsConfirming(true)}
        >
          {`Delete ${countNoun({ count: targets.length, one: 'merged branch', many: 'merged branches' })}${size}`}
        </Button>
      )}
    />
  );
};
