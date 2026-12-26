import type { Project, WorkspaceGitStatus } from '@goodboy/types';
import type { RepoStatusRow } from '../../hooks/useRepoStatus';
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
    <LazyProjectGitDetail
      project={project}
      status={status}
      isPullElsewhere={row?.facts.isPullable === true && status?.branch === row.base}
    />
  </section>
);
