import { folderHasNoBranchesLineOf } from './folderHasNoBranchesLineOf';
import { isFolderPlace } from './isFolderPlace';
import { isUsableMount, type PickableMount } from './mountPick';
import { placeLabelOf } from './placeLabelOf';

export const NO_MOUNTS_LINE =
  'MOUNTS: none attached yet. This does not stop any work: delegate a role that changes files as usual: the project the task names is attached, or the user picks the folder. You can also send a mount block to attach a project yourself.';

type MountsLineParams = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly finishedIds?: ReadonlyArray<string>;
};

const FOLDER_RULE =
  'A child writes there with the "area" and no "branch". Nothing is committed or pushed, a git or scribe job has nothing to do there, and an edit block does not work there: send one light implementer.';

type FoldersParams = {
  readonly mounts: ReadonlyArray<PickableMount>;
};

const foldersLineOf = ({ mounts }: FoldersParams): string => {
  const places = mounts.filter((mount) => isFolderPlace({ mount }));
  const names = places
    .filter((mount) => isUsableMount({ mount }))
    .map((mount) => mount.mountName ?? 'unnamed');
  const gone = places
    .filter((mount) => mount.diskState === 'missing')
    .map(
      (mount) =>
        ` The folder of ${mount.mountName ?? 'unnamed'} is gone. The user has to choose it again.`,
    );
  const [only] = names;
  if (only === undefined) {
    return gone.join('');
  }
  const fact =
    names.length === 1
      ? folderHasNoBranchesLineOf({ name: only })
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''} work in their folders and have no branches.`;
  return ` ${fact} ${FOLDER_RULE}${gone.join('')}`;
};

export const buildMountsLine = ({ mounts, finishedIds = [] }: MountsLineParams): string => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }));
  const folders = foldersLineOf({ mounts });
  if (usable.length === 0) {
    return `${NO_MOUNTS_LINE}${folders}`;
  }
  const entries = usable.map((mount) => {
    const suffix = finishedIds.includes(mount.id) ? ', finished: its pull request ended' : '';
    return placeLabelOf({ mount, suffix });
  });
  return `MOUNTS: ${entries.join('; ')}.${folders}`;
};
