import { paneDropRegistry, paneLeavesOf, paneMarksOf, type PaneNode } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { LayoutGrid } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import type { PaletteEntry, PaletteStep } from '../types';

type Params = {
  readonly tree: PaneNode | null;
  readonly workspaceId: WorkspaceId | null;
  readonly maximizedId: SessionId | null;
};

type StepParams = {
  readonly id: string;
  readonly title: string;
  readonly workspaceId: WorkspaceId;
  readonly isMaximized: boolean;
};

const RESTORE_LABEL = 'Restore to move this panel';

const restoreStepOf = ({ title, workspaceId }: StepParams): PaletteStep => ({
  title: `Move ${title}`,
  placeholder: 'Pick a place',
  entries: [
    {
      key: 'stage-move:restore',
      label: RESTORE_LABEL,
      kind: 'action',
      group: 'action',
      icon: LayoutGrid,
      run: () => useAppStore.getState().setStageMaximized({ workspaceId, sessionId: null }),
    },
  ],
});

const moveStepOf = ({ id, title, workspaceId, isMaximized }: StepParams): PaletteStep | null => {
  if (isMaximized) {
    return restoreStepOf({ id, title, workspaceId, isMaximized });
  }
  const target = paneDropRegistry.current();
  if (target === null) {
    return null;
  }
  const { marks } = paneMarksOf({
    cells: target.cells(),
    id,
    judge: target.judge,
    landing: target.landing,
  });
  const entries = marks.flatMap((mark): ReadonlyArray<PaletteEntry> => {
    const judgement = target.judge({ id, zone: mark.zone });
    if (!judgement.isAllowed) {
      return [];
    }
    return [
      {
        key: `stage-move:${id}:${mark.id}`,
        label: judgement.label,
        kind: 'action',
        group: 'action',
        icon: LayoutGrid,
        run: () => {
          const request = { id, zone: mark.zone };
          if (target.judge(request).isAllowed) {
            void target.onDrop(request);
          }
        },
      },
    ];
  });
  return entries.length === 0
    ? null
    : { title: `Move ${title}`, placeholder: 'Pick a place', entries };
};

export const stagePaneEntries = ({
  tree,
  workspaceId,
  maximizedId,
}: Params): ReadonlyArray<PaletteEntry> => {
  const leaves = tree === null ? [] : paneLeavesOf({ tree });
  if (workspaceId === null || leaves.length < 2) {
    return [];
  }
  const { sessions } = useAppStore.getState();
  return leaves.flatMap((leaf): ReadonlyArray<PaletteEntry> => {
    const session = sessionById(sessions, leaf.id);
    if (session === undefined) {
      return [];
    }
    const title = sessionTitle({ session });
    return [
      {
        key: `stage-move:${leaf.id}`,
        label: `Move ${title}…`,
        kind: 'page',
        group: 'action',
        icon: LayoutGrid,
        step: () =>
          moveStepOf({ id: leaf.id, title, workspaceId, isMaximized: maximizedId !== null }),
        run: () => undefined,
      },
    ];
  });
};
