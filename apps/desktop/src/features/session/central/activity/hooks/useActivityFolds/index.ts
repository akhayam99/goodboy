import { useMemo, useState } from 'react';
import {
  useRunFolds,
  type RunFoldsApi,
} from '../../../../components/LeadPage/RunGraph/useRunFolds';
import type { RunFolds } from '../../../../hooks/useRunView';
import type { SpineItem } from '../../../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly forcedOpenIds: ReadonlyArray<string>;
};

type OpenState = Readonly<{
  openKey: string | null;
  folds: RunFolds;
}>;

export type ActivityFolds = Readonly<{
  storyKey: string | null;
  folds: RunFoldsApi;
}>;

const NOTHING_OPEN: OpenState = { openKey: null, folds: {} };

export const useActivityFolds = ({ items, forcedOpenIds }: Params): ActivityFolds => {
  const [open, setOpen] = useState<OpenState>(NOTHING_OPEN);
  const openByDefault = useMemo(
    () =>
      new Set(
        items.flatMap((item) => (item.kind === 'request' && item.work.isLive ? [item.id] : [])),
      ),
    [items],
  );
  const own = useRunFolds({
    runView: { folds: open.folds, setOpen },
    openByDefault,
    storyKey: open.openKey,
  });
  const forced = useMemo(() => new Set(forcedOpenIds), [forcedOpenIds]);
  const folds = useMemo(
    (): RunFoldsApi => ({
      ...own,
      isOpenOf: ({ key }) => own.chosenOf({ key }) ?? (forced.has(key) || own.isOpenOf({ key })),
    }),
    [forced, own],
  );
  return { storyKey: open.openKey, folds };
};
