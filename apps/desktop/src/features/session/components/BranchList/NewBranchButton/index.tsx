import { useCallback, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { AnchoredPopover, Button, MenuList, useDropdown, type MenuEntry } from '@goodboy/ui';
import type { Project, ProjectId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { projectById } from '../../../../../store/slices/projects/projectIndex';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../shared/utils/names';
import { projectNewBranchEventOf } from '../../../../actions/kinds/project';
import { sessionProjectIdsOf } from '../../../sessionProjectIdsOf';

type Props = {
  readonly sessionId: SessionId;
};

type StartParams = {
  readonly projectId: ProjectId;
};

export const NewBranchButton = ({ sessionId }: Props) => {
  const dropdown = useDropdown({ width: 'w-60', expectedHeight: 120 });
  const projects = useAppStore(
    useShallow((state) =>
      sessionProjectIdsOf({ state, sessionId }).flatMap((projectId): ReadonlyArray<Project> => {
        const project = projectById(state.projects, projectId);
        return project?.kind === 'repo' ? [project] : [];
      }),
    ),
  );
  const [only] = projects;
  const isChoice = projects.length > 1;
  const start = useCallback(
    ({ projectId }: StartParams): void => {
      window.dispatchEvent(new CustomEvent(projectNewBranchEventOf({ sessionId, projectId })));
    },
    [sessionId],
  );
  const entries = useMemo<ReadonlyArray<MenuEntry>>(
    () =>
      projects.map((project) => ({
        kind: 'item',
        key: project.id,
        label: project.name,
        icon: CONCEPT_ICONS.projectFolder,
        onSelect: () => start({ projectId: project.id }),
      })),
    [projects, start],
  );
  if (only === undefined) {
    return null;
  }
  const press = (): void => {
    if (isChoice) {
      dropdown.toggle();
      return;
    }
    start({ projectId: only.id });
  };
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <Button
          variant="quiet"
          size="sm"
          isFlush
          aria-haspopup={isChoice ? 'menu' : 'dialog'}
          aria-expanded={isChoice ? dropdown.open : undefined}
          onClick={press}
        >
          {NAMES.newBranch}
        </Button>
      }
    >
      <MenuList label={`${NAMES.newBranch} in`} entries={entries} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
