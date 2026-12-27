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

const NOTHING_SHUT: ReadonlySet<string> = new Set();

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
  const [shut, setShut] = useState(NOTHING_SHUT);
  const stillShut = [...shut].filter((key) => forced.has(key));
  if (stillShut.length !== shut.size) {
    setShut(new Set(stillShut));
  }
  const folds = useMemo(
    (): RunFoldsApi => ({
      ...own,
      isOpenOf: ({ key }) => (forced.has(key) ? !shut.has(key) : own.isOpenOf({ key })),
      setFold: ({ key, isOpen }) => {
        if (!forced.has(key)) {
          own.setFold({ key, isOpen });
          return;
        }
        setShut(new Set(isOpen ? [...shut].filter((other) => other !== key) : [...shut, key]));
      },
      show: ({ storyKey, foldKeys }) => {
        setShut(new Set([...shut].filter((key) => !foldKeys.includes(key))));
        own.show({ storyKey, foldKeys });
      },
    }),
    [forced, own, shut],
  );
  return { storyKey: open.openKey, folds };
};
