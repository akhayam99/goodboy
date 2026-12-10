import { useCallback, useState } from 'react';
import { artifactBranchRowKeyOf } from '../../../artifactBranchRowKeys';
import type { ArtifactBranchView } from '../../../artifactListRows';

type Params = {
  readonly view: ArtifactBranchView | null;
  readonly returnRowId: string | null;
};

type KeyParams = {
  readonly key: string;
};

export type BranchGroupFolds = {
  readonly openGroups: ReadonlySet<string>;
  readonly toggleGroup: (params: KeyParams) => void;
  readonly openGroup: (params: KeyParams) => void;
};

export const useBranchGroupFolds = ({ view, returnRowId }: Params): BranchGroupFolds => {
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        (view?.groups ?? [])
          .filter((group) =>
            group.items.some(
              (item) =>
                artifactBranchRowKeyOf({ groupKey: group.key, rowId: item.row.id }) === returnRowId,
            ),
          )
          .map((group) => group.key),
      ),
  );

  const toggleGroup = useCallback(({ key }: KeyParams) => {
    setOpenGroups((open) => {
      if (open.has(key)) {
        return new Set([...open].filter((entry) => entry !== key));
      }
      return new Set([...open, key]);
    });
  }, []);

  const openGroup = useCallback(({ key }: KeyParams) => {
    setOpenGroups((open) => new Set([...open, key]));
  }, []);

  return { openGroups, toggleGroup, openGroup };
};
