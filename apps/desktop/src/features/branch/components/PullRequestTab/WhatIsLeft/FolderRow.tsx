import { useEffect, useState } from 'react';
import { Button } from '@goodboy/ui';
import { Folder } from '@goodboy/ui/icons';
import { formatBytes } from '../../../../../shared/utils/formatBytes';
import { NAMES } from '../../../../../shared/utils/names';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { worktreeDirectorySize } from '../../../../worktree/worktree';
import type { BranchPrimary } from '../../../branchPrimary';
import { branchVerbStateOf } from '../../../branchVerbStateOf';
import type { StepVerbControls } from '../MergeBox/StepVerb';
import { LeftRow } from './LeftRow';
import { computerWord } from '../../../../../shared/platform/computerWord';

export type FolderSize = {
  readonly path: string;
  readonly bytes: number;
};

type Props = {
  readonly action: BranchPrimary;
  readonly controls: StepVerbControls;
  readonly worktreePath: string;
  readonly isOriginGoing: boolean;
  readonly onSize: (params: FolderSize) => void;
};

export const FolderRow = ({ action, controls, worktreePath, isOriginGoing, onSize }: Props) => {
  const [measured, setMeasured] = useState<FolderSize | null>(null);
  useEffect(() => {
    let isCurrent = true;
    worktreeDirectorySize({ path: worktreePath })
      .then((size) => {
        if (isCurrent && !size.isPartial && size.sizeBytes !== null) {
          const next = { path: worktreePath, bytes: size.sizeBytes };
          setMeasured(next);
          onSize(next);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setMeasured(null);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [onSize, worktreePath]);
  const state = branchVerbStateOf({ action, controls });
  const look = actionButtonLookOf({ verb: action.actionId, variant: 'primary' });
  const size = measured?.path === worktreePath ? formatBytes({ bytes: measured.bytes }) : null;
  const goes = [
    size,
    'Installed packages and build output go too',
    isOriginGoing ? 'So does the branch on origin, by your after-merge setting' : null,
  ]
    .filter((part) => part !== null)
    .join('. ');
  return (
    <LeftRow
      icon={Folder}
      title={`The folder and the branch are still on this ${computerWord()}`}
      detail={action.blockedReason ?? goes}
    >
      <Button
        size="sm"
        data-demo-anchor="delete-folder"
        variant={look.variant}
        intent={look.intent}
        disabled={action.blockedReason !== null}
        isBusy={state.isBusy}
        busyLabel={state.label}
        onClick={() => controls.press(action)}
      >
        {NAMES.deleteFolderAndBranch}
      </Button>
    </LeftRow>
  );
};
