import type { Project, ProjectId } from '@goodboy/types';
import { Button, EmptyLine, ICON_SIZE, TEXT_ROLE, TruncatedText, cn } from '@goodboy/ui';
import { ArrowDownToLine } from '@goodboy/ui/icons';
import { RepoStateNote } from '../../../../features/workspace/components/RepoStatus/RepoStateNote';
import type { RepoStatus } from '../../../../features/workspace/hooks/useRepoStatus';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../shared/utils/countNoun';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { OverviewCard } from './OverviewCard';
import { OverviewProjectPull } from './OverviewProjectPull';
import { OverviewRow } from './OverviewRow';
import { isRepoRowOpen } from './isRepoRowOpen';
import type { OverviewWork } from './overviewWorkOf';

type OpenProjectParams = {
  readonly projectId: ProjectId;
};

type Props = {
  readonly projects: ReadonlyArray<Project>;
  readonly work: OverviewWork['byProject'];
  readonly repoStatus: RepoStatus;
  readonly onOpen: () => void;
  readonly onOpenProject: (params: OpenProjectParams) => void;
};

type WorkParams = {
  readonly project: Project;
  readonly work: OverviewWork['byProject'];
};

const NO_WORK = 'No open work';
const NO_DESCRIPTION = 'No description';
const ROW_GRID = 'col-span-full grid grid-cols-subgrid items-baseline';

const workLineOf = ({ project, work }: WorkParams): string => {
  const known = work[project.id];
  if (known === undefined) {
    return NO_WORK;
  }
  return joinFacts({
    facts: [
      countNoun({ count: known.sessions, one: 'session' }),
      known.pullRequests > 0 ? countNoun({ count: known.pullRequests, one: 'pull request' }) : null,
    ],
  });
};

export const ProjectsCard = ({
  projects,
  work: byProject,
  repoStatus,
  onOpen,
  onOpenProject,
}: Props) => {
  const { behind, rows } = repoStatus;
  const hasOpenRow = projects.some((project) => isRepoRowOpen({ row: rows.get(project.id) }));
  const repoCount = projects.filter((project) => project.kind === 'repo').length;
  const folderCount = projects.length - repoCount;
  return (
    <OverviewCard
      title="Projects"
      icon={CONCEPT_ICONS.projectRepo}
      actionLabel="Add project"
      onAction={onOpen}
      className="@min-[44rem]:col-span-2"
    >
      {projects.length === 0 ? (
        <EmptyLine>No projects yet. Add a repo or a folder to start.</EmptyLine>
      ) : (
        <>
          <div className="flex min-w-0 flex-wrap items-center gap-tight">
            <p className="text-meta text-muted-foreground">
              {joinFacts({
                facts: [
                  repoCount > 0 ? countNoun({ count: repoCount, one: 'repo' }) : null,
                  folderCount > 0 ? countNoun({ count: folderCount, one: 'plain folder' }) : null,
                ],
              })}
            </p>
            {behind.behindCount === 0 ? null : (
              <Button variant="quiet" size="xs" isFlush onClick={onOpen}>
                <ArrowDownToLine size={ICON_SIZE.row} aria-hidden />
                {behind.name}
              </Button>
            )}
          </div>
          <ul
            className={cn(
              'grid gap-x-default gap-y-tight',
              hasOpenRow
                ? 'grid-cols-[auto_minmax(0,1fr)_auto_auto_auto]'
                : 'grid-cols-[auto_minmax(0,1fr)_auto_auto]',
            )}
          >
            {projects.map((project) => {
              const Icon =
                project.kind === 'repo' ? CONCEPT_ICONS.projectRepo : CONCEPT_ICONS.projectFolder;
              const description = project.description?.trim() ?? '';
              const row = rows.get(project.id);
              const openRow = isRepoRowOpen({ row }) ? row : undefined;
              const workLine = workLineOf({ project, work: byProject });
              return (
                <OverviewRow
                  key={project.id}
                  label={
                    description === ''
                      ? `Edit ${project.name}`
                      : `Edit ${project.name}. ${description}`
                  }
                  onOpen={() => onOpenProject({ projectId: project.id })}
                  itemClassName={ROW_GRID}
                  frameClassName={ROW_GRID}
                  className={cn(ROW_GRID, 'px-2 py-1')}
                >
                  <span className="flex h-lh items-center self-start text-body">
                    <Icon size={ICON_SIZE.control} aria-hidden className="shrink-0" />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="break-words text-body text-foreground">{project.name}</span>
                    {description === '' ? (
                      <span className={cn('text-meta', TEXT_ROLE.hint)}>{NO_DESCRIPTION}</span>
                    ) : (
                      <TruncatedText
                        lines={2}
                        isFocusable
                        className="min-w-0 text-meta text-muted-foreground"
                      >
                        {description}
                      </TruncatedText>
                    )}
                  </span>
                  {hasOpenRow ? (
                    <OverviewProjectPull project={project} row={openRow} repoStatus={repoStatus} />
                  ) : null}
                  <span
                    className={cn(
                      'text-meta',
                      workLine === NO_WORK ? TEXT_ROLE.hint : TEXT_ROLE.secondary,
                    )}
                  >
                    {workLine}
                  </span>
                  {project.kind === 'repo' && project.baseBranch != null ? (
                    <code className="rounded-md bg-muted px-2 text-code text-foreground">
                      {project.baseBranch}
                    </code>
                  ) : (
                    <span />
                  )}
                  {openRow === undefined || openRow.facts.note === null ? null : (
                    <span className="-col-end-1 col-start-2">
                      <RepoStateNote project={project} facts={openRow.facts} />
                    </span>
                  )}
                </OverviewRow>
              );
            })}
          </ul>
        </>
      )}
    </OverviewCard>
  );
};
