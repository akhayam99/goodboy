import { useMemo, type ReactNode } from 'react';
import { PULL_REQUEST_NOUNS } from '@goodboy/core/review-source';
import { EmptyState } from '@goodboy/ui';
import type { BranchCommit, PullRequestHost, Session, SessionExternalTask } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../../store';
import type { BranchNextStep } from '../../../branchNextStepOf';
import { pullRequestPrefillOf } from '../../../pullRequestPrefillOf';
import { BranchConflicts } from '../BranchConflicts';
import { NoPullRequest } from '../NoPullRequest';

type Props = {
  readonly hostForm: ReactNode;
  readonly host: PullRequestHost;
  readonly session: Session;
  readonly mountPath: string | null;
  readonly branch: string | null;
  readonly step: BranchNextStep;
  readonly hasHeadStep?: boolean;
  readonly configuredBase: string | null;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly conflictFiles: ReadonlyArray<string>;
  readonly isConnected: boolean;
  readonly onConnected: () => void;
  readonly onCreated: () => void;
};

const NO_TASKS: ReadonlyArray<SessionExternalTask> = [];

export const BranchStartPage = ({
  hostForm,
  host,
  session,
  mountPath,
  branch,
  step,
  hasHeadStep = false,
  configuredBase,
  commits,
  conflictFiles,
  isConnected,
  onConnected,
  onCreated,
}: Props) => {
  const tasks = useAppStore((state) => state.sessionExternalTasks[session.id] ?? NO_TASKS);
  const projectId = useAppStore(
    (state) =>
      (state.sessionProjectMounts[session.id] ?? []).find(
        (mount) => mount.worktreePath === mountPath,
      )?.projectId ?? null,
  );
  const prefill = useMemo(
    () => pullRequestPrefillOf({ commits, tasks, projectId, branch }),
    [branch, commits, projectId, tasks],
  );
  const isStatusLoaded = step.ahead !== null;
  const noun = PULL_REQUEST_NOUNS[host].long;
  const main = () => {
    if (step.state === 'conflict') {
      return <BranchConflicts files={conflictFiles} requestNoun={noun} />;
    }
    if (isStatusLoaded && step.state === 'empty') {
      return (
        <EmptyState
          size="page"
          icon={CONCEPT_ICONS.commits}
          title="No commits on this branch yet"
          description={`Commit on this branch to start a ${noun}`}
        />
      );
    }
    if (hostForm !== null) {
      return hostForm;
    }
    return (
      <NoPullRequest
        session={session}
        mountPath={mountPath}
        prefill={prefill}
        defaultBase={configuredBase ?? ''}
        submitVariant={hasHeadStep ? 'secondary' : 'primary'}
        isRepoMissing={false}
        isConnected={isConnected}
        onConnected={onConnected}
        onCreated={onCreated}
      />
    );
  };
  return (
    <div data-branch-start={step.state} className="@container flex min-w-0 flex-col gap-section">
      {main()}
    </div>
  );
};
