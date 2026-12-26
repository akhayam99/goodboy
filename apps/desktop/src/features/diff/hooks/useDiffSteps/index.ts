import { useCallback, useMemo, useState } from 'react';
import type { FileDiff } from '@goodboy/types';
import type { DiffGroups, DiffThread, DiffViewed } from '../../components/DiffView/types';
import type { ChangeTree } from '../../lib/changeTree';
import { diffStepsOf } from '../../lib/diffStepsOf';
import type { ViewedState } from '../../lib/reviewedFiles';

type Params = {
  readonly tree: ChangeTree;
  readonly threads: ReadonlyArray<DiffThread>;
  readonly viewed: DiffViewed;
  readonly activePath: string | null;
};

type GroupIdParams = {
  readonly id: string;
};

type PathParams = {
  readonly path: string;
};

export type DiffStepsState = {
  readonly steps: ReadonlyArray<FileDiff>;
  readonly groups: DiffGroups;
  readonly viewed: DiffViewed;
  readonly landingOf: (params: PathParams) => string;
};

const NO_GROUPS: NonNullable<ChangeTree['groups']> = [];
const NOTHING: ReadonlySet<string> = new Set();
const UNIT_STATES: ReadonlyArray<ViewedState> = ['checking', 'stale', 'unread', 'none'];

export const useDiffSteps = ({ tree, threads, viewed, activePath }: Params): DiffStepsState => {
  const [openGroupIds, setOpenGroupIds] = useState(NOTHING);
  const [pickedPaths, setPickedPaths] = useState(NOTHING);
  const [seenGroups, setSeenGroups] = useState(tree.groups);
  if (tree.groups !== seenGroups) {
    setSeenGroups(tree.groups);
    const isRepeatedIn = ({ groups: known = NO_GROUPS }: Pick<ChangeTree, 'groups'>): boolean =>
      known.some(
        (group) => group.kind === 'same' && group.files.some((file) => file.path === activePath),
      );
    if (activePath !== null && isRepeatedIn(tree) && !isRepeatedIn({ groups: seenGroups })) {
      setPickedPaths(new Set([...pickedPaths, activePath]));
    }
  }
  const alonePaths = useMemo(
    () =>
      new Set([
        ...pickedPaths,
        ...threads.filter((thread) => !thread.isResolved).map((thread) => thread.filePath),
      ]),
    [pickedPaths, threads],
  );
  const { files, units, leadOf, openAt } = useMemo(
    () =>
      diffStepsOf({
        files: tree.files,
        groups: tree.groups ?? NO_GROUPS,
        openIds: openGroupIds,
        alonePaths,
      }),
    [alonePaths, openGroupIds, tree],
  );
  const { stateOf, onToggle, onToggleAll } = viewed;
  const toggleStep = useCallback<DiffViewed['onToggle']>(
    (file, isViewed) => {
      const unit = units.get(file.path);
      if (unit === undefined || onToggleAll === undefined) {
        onToggle(file, isViewed);
        return;
      }
      onToggleAll({ files: unit.members, isViewed });
    },
    [onToggle, onToggleAll, units],
  );
  const stepStateOf = useCallback<DiffViewed['stateOf']>(
    (file) => {
      const unit = units.get(file.path);
      if (unit === undefined) {
        return stateOf(file);
      }
      const states = new Set(unit.members.map((member) => stateOf(member)));
      return UNIT_STATES.find((state) => states.has(state)) ?? 'viewed';
    },
    [stateOf, units],
  );
  const stepViewed = useMemo<DiffViewed>(
    () => ({ ...viewed, stateOf: stepStateOf, onToggle: toggleStep }),
    [stepStateOf, toggleStep, viewed],
  );
  const toggleGroup = useCallback(({ id }: GroupIdParams): void => {
    setOpenGroupIds((current) =>
      current.has(id)
        ? new Set([...current].filter((candidate) => candidate !== id))
        : new Set([...current, id]),
    );
  }, []);
  const landingOf = useCallback(
    ({ path }: PathParams): string => {
      const lead = leadOf.get(path);
      if (lead === undefined || lead === path) {
        return path;
      }
      if (units.get(lead)?.group.kind === 'moved') {
        return lead;
      }
      setPickedPaths((current) => new Set([...current, path]));
      return path;
    },
    [leadOf, units],
  );
  const groups = useMemo<DiffGroups>(
    () => ({ units, openAt, openIds: openGroupIds, onToggleOpen: toggleGroup }),
    [openAt, openGroupIds, toggleGroup, units],
  );
  return { steps: files, groups, viewed: stepViewed, landingOf };
};
