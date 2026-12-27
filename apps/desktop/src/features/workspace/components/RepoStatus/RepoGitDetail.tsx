import type { Project, WorkspaceGitStatus } from '@goodboy/types';
import type { RepoStatusRow } from '../../hooks/useRepoStatus';
import { Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { openProjectTerminal } from '../../../terminal/openProjectTerminal';
import { LazyProjectGitDetail } from '../ProjectGitPill/LazyProjectGitDetail';

type Props = {
  readonly project: Project;
  readonly row: RepoStatusRow | undefined;
  readonly status: WorkspaceGitStatus | null;
};

export const RepoGitDetail = ({ project, row, status }: Props) => (
  <section aria-label={`Git of ${project.name}`} className="flex flex-col gap-1">
    <span className="text-meta text-muted-foreground">Git</span>
    {row === undefined || row.facts.word === '' ? null : (
      <p className="text-meta text-foreground">
        {`${row.facts.word}. `}
        <span className="text-muted-foreground">{row.facts.tooltip}</span>
      </p>
    )}
    {row !== undefined && row.rank === null && row.facts.hasTerminal ? (
      <Button
        size="xs"
        variant="secondary"
        aria-label={`${NAMES.openInTerminal}: ${project.name}`}
        className="self-start"
        onClick={() => openProjectTerminal({ project })}
      >
        {NAMES.openInTerminal}
      </Button>
    ) : null}
    <LazyProjectGitDetail
      project={project}
      status={status}
      isPullElsewhere={row?.facts.isPullable === true && status?.branch === row.base}
    />
  </section>
);
