import { useState } from 'react';
import { DrawerFrame, EmptyState } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { branchGithubOf } from '../../../store/slices/github/branchGithubOf';
import {
  sessionPullRequestHostOf,
  sessionPullRequestOf,
} from '../../../store/slices/review-source/sessionPullRequestOf';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { FileDiffDrawer } from '../../../features/diff/components/FileDiffDrawer';
import { useSessionDiff } from '../../../features/diff/hooks/useSessionDiff';
import { branchTabPlaceOf } from '../../../features/branch/branchTabPlaceOf';
import { pullRequestNumberLabel } from '../../../features/branch/pullRequestNumberLabel';
import { PullRequestDockFiles } from './PullRequestDockFiles';
import { PullRequestDockSummary } from './PullRequestDockSummary';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly onClose: () => void;
};

const NO_COMMENTS: ReadonlyArray<never> = [];

export const PullRequestDock = ({ sessionId, mountId, onClose }: Props) => {
  const [openPath, setOpenPath] = useState<string | null>(null);
  const mounts = useAppStore((s) => s.sessionProjectMounts?.[sessionId] ?? EMPTY_ARRAY);
  const mount = mounts.find((candidate) => candidate.mountId === mountId) ?? null;
  const pr = useAppStore((s) => sessionPullRequestOf({ state: s, sessionId, mountId }));
  const host = useAppStore((s) => sessionPullRequestHostOf({ state: s, sessionId, mountId }));
  const comments = useAppStore(
    (s) => branchGithubOf({ state: s, sessionId, mountId })?.detail?.comments ?? NO_COMMENTS,
  );
  const navigate = useAppStore((s) => s.navigate);
  const worktreePath = mount?.worktreePath ?? null;
  const diff = useSessionDiff({ sessionId, worktreePath });
  const noPullRequestTitle = mount === null ? 'Pull request' : mount.branch;
  const title =
    pr === null
      ? noPullRequestTitle
      : `${pullRequestNumberLabel({ host, number: pr.number })} ${pr.title}`;
  const openPage = () => navigate({ to: branchTabPlaceOf({ sessionId, mountId, tab: 'pr' }) });
  if (openPath !== null && worktreePath !== null) {
    return (
      <FileDiffDrawer
        sessionId={sessionId}
        source={{ kind: 'worktree', worktreePath }}
        path={openPath}
        back={{
          label: pr === null ? 'Back to the changes' : 'Back to the pull request',
          onBack: () => setOpenPath(null),
        }}
        onClose={onClose}
      />
    );
  }
  return (
    <DrawerFrame
      title={title}
      icon={CONCEPT_ICONS.pr}
      page={{ tooltip: 'Open the full page', onOpen: openPage }}
      onClose={onClose}
    >
      {mount === null ? (
        <div className="p-default">
          <EmptyState
            icon={CONCEPT_ICONS.pr}
            title="This branch is gone"
            description="The folder left this session."
          />
        </div>
      ) : pr === null ? (
        <div data-branch-changes-dock="" className="flex min-w-0 flex-col gap-default p-default">
          <PullRequestDockFiles
            files={diff.files}
            isLoading={diff.loading}
            error={diff.error}
            onRetry={diff.refresh}
            onOpen={setOpenPath}
          />
        </div>
      ) : (
        <PullRequestDockSummary
          sessionId={sessionId}
          mountId={mountId}
          pr={pr}
          host={host}
          files={diff.files}
          isLoadingFiles={diff.loading}
          filesError={diff.error}
          onRetryFiles={diff.refresh}
          comments={comments}
          onOpenFile={setOpenPath}
        />
      )}
    </DrawerFrame>
  );
};
