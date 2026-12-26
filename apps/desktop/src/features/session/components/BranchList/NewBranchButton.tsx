import { useShallow } from 'zustand/react/shallow';
import { AnchoredPopover, Button, SelectableRow, useDropdown } from '@goodboy/ui';
import type { Project, ProjectId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { NAMES } from '../../../../shared/utils/names';
import { projectNewBranchEventOf } from '../../../actions/kinds/project';
import { sessionProjectIdsOf } from '../../sessionProjectIdsOf';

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
  const start = ({ projectId }: StartParams): void => {
    dropdown.close();
    window.dispatchEvent(new CustomEvent(projectNewBranchEventOf({ sessionId, projectId })));
  };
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
      role="dialog"
      ariaLabel={`${NAMES.newBranch} in`}
      anchorClassName="shrink-0"
      bodyClassName="flex flex-col p-1"
      trigger={
        <Button
          variant="quiet"
          size="sm"
          isFlush
          aria-haspopup="dialog"
          aria-expanded={isChoice ? dropdown.open : undefined}
          onClick={press}
        >
          {NAMES.newBranch}
        </Button>
      }
    >
      {projects.map((project) => (
        <SelectableRow
          key={project.id}
          selected={false}
          onClick={() => start({ projectId: project.id })}
          className="min-h-8 px-2 text-ui"
        >
          {project.name}
        </SelectableRow>
      ))}
    </AnchoredPopover>
  );
};
