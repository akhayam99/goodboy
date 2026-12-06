import type {
  FileDiff,
  MountId,
  PrComment,
  PullRequestHost,
  PullRequestState,
  SessionId,
} from '@goodboy/types';
import { SectionLabel } from '@goodboy/ui';
import { pullRequestKindOf } from '../../../shared/utils/pullRequestKind';
import { BranchChecks } from '../../../features/branch/components/BranchChecks';
import { BranchStateChip } from '../../../features/branch/components/BranchHeader/BranchStateChip';
import { PullRequestHeaderLine } from '../../../features/branch/components/PullRequestTab/PullRequestHeaderLine';
import { PullRequestDockConversation } from './PullRequestDockConversation';
import { PullRequestDockFiles } from './PullRequestDockFiles';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly pr: PullRequestState;
  readonly host: PullRequestHost;
  readonly files: ReadonlyArray<FileDiff>;
  readonly isLoadingFiles: boolean;
  readonly filesError: string | null;
  readonly onRetryFiles: () => void;
  readonly comments: ReadonlyArray<PrComment>;
  readonly onOpenFile: (path: string) => void;
};

export const PullRequestDockSummary = ({
  sessionId,
  mountId,
  pr,
  host,
  files,
  isLoadingFiles,
  filesError,
  onRetryFiles,
  comments,
  onOpenFile,
}: Props) => (
  <div data-pr-dock="" className="flex min-w-0 flex-col gap-4 p-4">
    <div className="flex min-w-0 flex-col gap-2">
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        <BranchStateChip
          state={pullRequestKindOf({ state: pr.state, isDraft: pr.isDraft })}
          host={host}
        />
        <PullRequestHeaderLine pr={pr} host={host} />
      </span>
    </div>
    <section className="flex flex-col gap-1">
      <SectionLabel label="Checks" headingLevel={3} />
      <BranchChecks sessionId={sessionId} mountId={mountId} remoteHost={host} />
    </section>
    <PullRequestDockFiles
      files={files}
      isLoading={isLoadingFiles}
      error={filesError}
      onRetry={onRetryFiles}
      onOpen={onOpenFile}
    />
    <PullRequestDockConversation comments={comments} isHostRead={host === 'github'} />
  </div>
);
