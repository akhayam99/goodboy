import { isUsableMount, type PickableMount } from './mountPick';

export const NO_MOUNTS_LINE =
  'MOUNTS: none attached yet. This does not stop any work: delegate a role that changes files as usual: the project the task names is attached, or the user picks the folder. You can also send a mount block to attach a project yourself.';

type MountsLineParams = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly finishedIds?: ReadonlyArray<string>;
};

export const buildMountsLine = ({ mounts, finishedIds = [] }: MountsLineParams): string => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }));
  if (usable.length === 0) {
    return NO_MOUNTS_LINE;
  }
  const entries = usable.map((mount) => {
    const finished = finishedIds.includes(mount.id) ? ', finished: its pull request ended' : '';
    return `${mount.id} (${mount.mountName ?? 'unnamed'}, branch ${mount.branch}${finished})`;
  });
  return `MOUNTS: ${entries.join('; ')}.`;
};
