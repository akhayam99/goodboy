import type { Project } from '@goodboy/types';
import { RepoStateAction } from '../../../../features/workspace/components/RepoStatus/RepoStateAction';
import { RepoStateMark } from '../../../../features/workspace/components/RepoStatus/RepoStateMark';
import type { RepoStatus, RepoStatusRow } from '../../../../features/workspace/hooks/useRepoStatus';

type Props = {
  readonly project: Project;
  readonly row: RepoStatusRow | undefined;
  readonly repoStatus: RepoStatus;
};

export const OverviewProjectPull = ({ project, row, repoStatus }: Props) => (
  <span className="flex items-center justify-end gap-tight">
    {row === undefined ? null : (
      <>
        <RepoStateMark facts={row.facts} />
        <RepoStateAction
          name={project.name}
          row={row}
          isChecking={repoStatus.isChecking}
          onPull={() => void repoStatus.pull({ projectIds: [project.id] })}
          onRetry={repoStatus.recheck}
        />
      </>
    )}
  </span>
);
