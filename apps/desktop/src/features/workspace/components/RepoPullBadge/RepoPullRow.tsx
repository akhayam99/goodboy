import type { Project } from '@goodboy/types';
import { TruncatedText } from '@goodboy/ui';
import type { RepoStatus, RepoStatusRow } from '../../hooks/useRepoStatus';
import { RepoStateAction } from '../RepoStatus/RepoStateAction';
import { RepoStateMark } from '../RepoStatus/RepoStateMark';
import { RepoStateNote } from '../RepoStatus/RepoStateNote';

type Props = {
  readonly project: Project;
  readonly row: RepoStatusRow;
  readonly status: RepoStatus;
  readonly onClose: () => void;
};

export const RepoPullRow = ({ project, row, status, onClose }: Props) => (
  <div data-pull-row={project.name} className="flex flex-col gap-1 px-3 py-1">
    <div className="flex min-h-7 items-center gap-tight">
      <TruncatedText className="min-w-0 flex-1 text-ui text-foreground">
        {project.name}
      </TruncatedText>
      <RepoStateMark facts={row.facts} isFocusable={false} />
      <RepoStateAction
        name={project.name}
        row={row}
        isChecking={status.isChecking}
        onPull={() => void status.pull({ projectIds: [project.id] })}
        onRetry={status.recheck}
      />
    </div>
    <RepoStateNote project={project} facts={row.facts} onOpened={onClose} />
  </div>
);
