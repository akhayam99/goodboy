import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { brandId, type ProjectId, type WorkspaceId } from '@goodboy/types';
import { FieldRow, Listbox } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly isFolderKnown: boolean;
  readonly isDisabled: boolean;
  readonly onPick: (projectId: ProjectId | null) => void;
};

const NO_PROJECT = '';
const NO_PROJECT_OPTION = { value: NO_PROJECT, label: 'No project' };

export const ImportProjectField = ({
  workspaceId,
  projectId,
  isFolderKnown,
  isDisabled,
  onPick,
}: Props) => {
  const projects = useAppStore(
    useShallow((state) =>
      state.projects.filter(
        (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
      ),
    ),
  );
  const options = useMemo(
    () => [
      NO_PROJECT_OPTION,
      ...projects.map((project) => ({ value: String(project.id), label: project.name })),
    ],
    [projects],
  );
  const isRepo = projectById(projects, projectId)?.kind === 'repo';
  const unknownHelp = isFolderKnown
    ? null
    : "This folder isn't in the workspace. Pick a project, or go on without one.";
  const help = isRepo
    ? "The session starts on a new branch. Changes you didn't commit in the original folder don't come along."
    : unknownHelp;

  return (
    <FieldRow label="Project" help={help} layout="stacked">
      <Listbox
        options={options}
        value={projectId === null ? NO_PROJECT : String(projectId)}
        disabled={isDisabled}
        onChange={(value) => onPick(value === NO_PROJECT ? null : brandId<ProjectId>({ value }))}
      />
    </FieldRow>
  );
};
