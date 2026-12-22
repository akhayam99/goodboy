import type { Project, ProjectId } from '@goodboy/types';
import { EmptyLine, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../shared/utils/countNoun';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { OverviewCard } from './OverviewCard';
import { OverviewRow } from './OverviewRow';
import type { OverviewWork } from './overviewWorkOf';

type OpenProjectParams = {
  readonly projectId: ProjectId;
};

type Props = {
  readonly projects: ReadonlyArray<Project>;
  readonly work: OverviewWork['byProject'];
  readonly onOpen: () => void;
  readonly onOpenProject: (params: OpenProjectParams) => void;
};

type WorkParams = {
  readonly project: Project;
  readonly work: OverviewWork['byProject'];
};

const workLineOf = ({ project, work }: WorkParams): string => {
  const known = work[project.id];
  if (known === undefined) {
    return 'No open work';
  }
  return joinFacts({
    facts: [
      countNoun({ count: known.sessions, one: 'session' }),
      known.pullRequests > 0 ? countNoun({ count: known.pullRequests, one: 'pull request' }) : null,
    ],
  });
};

export const ProjectsCard = ({ projects, work, onOpen, onOpenProject }: Props) => {
  const repoCount = projects.filter((project) => project.kind === 'repo').length;
  const folderCount = projects.length - repoCount;
  return (
    <OverviewCard
      title="Projects"
      icon={CONCEPT_ICONS.projectRepo}
      actionLabel="Add project"
      onAction={onOpen}
      className="lg:col-span-2"
    >
      {projects.length === 0 ? (
        <EmptyLine>No projects yet. Add a repo or a folder to start.</EmptyLine>
      ) : (
        <>
          <p className="text-meta text-muted-foreground">
            {joinFacts({
              facts: [
                repoCount > 0 ? countNoun({ count: repoCount, one: 'repo' }) : null,
                folderCount > 0 ? countNoun({ count: folderCount, one: 'plain folder' }) : null,
              ],
            })}
          </p>
          <ul className="flex flex-col gap-tight">
            {projects.map((project) => {
              const Icon =
                project.kind === 'repo' ? CONCEPT_ICONS.projectRepo : CONCEPT_ICONS.projectFolder;
              const description = project.description?.trim() ?? '';
              return (
                <OverviewRow
                  key={project.id}
                  label={`Edit ${project.name}`}
                  onOpen={() => onOpenProject({ projectId: project.id })}
                >
                  <Icon size={ICON_SIZE.control} aria-hidden className="shrink-0" />
                  <span className="w-40 shrink-0 truncate text-body text-foreground">
                    {project.name}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-body text-muted-foreground">
                    {description === '' ? 'Add a description' : description}
                  </span>
                  <span className="shrink-0 text-meta text-muted-foreground">
                    {workLineOf({ project, work })}
                  </span>
                  {project.kind === 'repo' && project.baseBranch != null ? (
                    <code className="shrink-0 rounded-md bg-muted px-2 text-code text-foreground">
                      {project.baseBranch}
                    </code>
                  ) : null}
                </OverviewRow>
              );
            })}
          </ul>
        </>
      )}
    </OverviewCard>
  );
};
