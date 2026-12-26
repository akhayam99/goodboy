import type { FileDiff } from '@goodboy/types';
import { changeGroupsOf } from './changeGroupsOf';
import type { ChangeTree, TreeRow } from './changeTree';
import { flatGroupRowsOf } from './flatGroupRowsOf';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
};

export const groupedTreeOf = ({ files }: Params): ChangeTree => {
  const groups = changeGroupsOf({ files });
  const rows = groups.flatMap(({ id, label, kind, files: members }): ReadonlyArray<TreeRow> =>
    flatGroupRowsOf({
      id,
      label,
      files: members,
      hint: kind === 'same' ? 'shown once' : null,
      isGroup: true,
    }),
  );
  return { rows, files: groups.flatMap((group) => group.files), groups };
};
