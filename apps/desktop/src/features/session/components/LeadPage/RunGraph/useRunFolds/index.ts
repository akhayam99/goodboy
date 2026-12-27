import { useCallback, useMemo, useState } from 'react';
import type { RunFolds, RunView } from '../../../../hooks/useRunView';

type Params = {
  readonly runView: Pick<RunView, 'folds' | 'setOpen'>;
  readonly openByDefault: ReadonlySet<string>;
  readonly storyKey: string | null;
};

type KeyParams = {
  readonly key: string;
};

type FoldParams = KeyParams & {
  readonly isOpen: boolean;
};

type StoryParams = {
  readonly storyKey: string | null;
};

type ShowParams = StoryParams & {
  readonly foldKeys: ReadonlyArray<string>;
};

export type RunFoldsApi = Readonly<{
  chosenOf: (params: KeyParams) => boolean | null;
  isOpenOf: (params: KeyParams) => boolean;
  setFold: (params: FoldParams) => void;
  setStory: (params: StoryParams) => void;
  show: (params: ShowParams) => void;
}>;

export const useRunFolds = ({ runView, openByDefault, storyKey }: Params): RunFoldsApi => {
  const { folds, setOpen } = runView;
  const [held, setHeld] = useState(openByDefault);
  if ([...openByDefault].some((key) => !held.has(key))) {
    setHeld(new Set([...held, ...openByDefault]));
  }
  const kept = useMemo(
    (): RunFolds => ({
      ...Object.fromEntries([...held].map((key) => [key, true])),
      ...folds,
    }),
    [folds, held],
  );
  const chosenOf = useCallback(({ key }: KeyParams) => folds[key] ?? null, [folds]);
  const isOpenOf = useCallback(({ key }: KeyParams) => kept[key] ?? false, [kept]);
  const setFold = useCallback(
    ({ key, isOpen }: FoldParams) =>
      setOpen({ openKey: storyKey, folds: { ...kept, [key]: isOpen } }),
    [kept, setOpen, storyKey],
  );
  const setStory = useCallback(
    ({ storyKey: next }: StoryParams) => setOpen({ openKey: next, folds: kept }),
    [kept, setOpen],
  );
  const show = useCallback(
    ({ storyKey: next, foldKeys }: ShowParams) =>
      setOpen({
        openKey: next,
        folds: { ...kept, ...Object.fromEntries(foldKeys.map((key) => [key, true])) },
      }),
    [kept, setOpen],
  );
  return useMemo(
    () => ({ chosenOf, isOpenOf, setFold, setStory, show }),
    [chosenOf, isOpenOf, setFold, setStory, show],
  );
};
