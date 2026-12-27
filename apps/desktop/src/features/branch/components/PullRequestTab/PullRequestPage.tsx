import { useMemo } from 'react';
import {
  PULL_REQUEST_NOUNS,
  REVIEW_SOURCE_LABEL,
  type PullRequestFailureKind,
} from '@goodboy/core/review-source';
import { SkeletonSwap } from '@goodboy/ui';
import type {
  MountId,
  PrDetail,
  PullRequestHost,
  PullRequestState,
  PullRequestView,
  Session,
  SessionProjectMount,
} from '@goodboy/types';
import type { PullRequestEdit } from '../../../../store/slices/pull-request-view/state';
import type { BranchTab } from '../../../../store/slices/navigation/types';
import type { RequestVerdictFacts } from '../../requestVerdictOf';
import type { BranchControls } from '../../hooks/useBranchControls';
import { useBranchWorkStop, type BranchLiveWork } from '../../hooks/useBranchWorkStop';
import { usePullRequestPort } from '../../hooks/usePullRequestPort';
import { pullRequestRunsOf } from '../../pullRequestRunsOf';
import { pullRequestThreadCountsOf } from '../../pullRequestThreadCountsOf';
import type { PullRequestReadiness } from '../../hooks/usePullRequestReadiness';
import type { ThreadEntry } from '../../../resolve/commentGroupsView';
import { pullRequestActivityOf } from './activityOf';
import { MergeBox } from './MergeBox';
import { mergeBoxOf } from './MergeBox/mergeBoxOf';
import { PullRequestActivity } from '../../../../shared/components/PullRequestActivity/PullRequestActivity';
import { Conversation } from './Conversation';
import { PullRequestActivitySkeleton } from './PullRequestActivitySkeleton';
import { PullRequestDescription } from './PullRequestDescription';
import { PullRequestProperties } from './PullRequestProperties';
import type { ReviewerRequest } from './ReviewersProperty';
import { ClosedBranch } from './WhatIsLeft/ClosedBranch';
import { WhatIsLeft } from './WhatIsLeft';
import { ViewErrorNotice } from './ViewErrorNotice';

export type PullRequestPageProps = {
  readonly session: Session;
  readonly host: PullRequestHost;
  readonly pr: PullRequestState;
  readonly mountId: MountId | null;
  readonly readiness: PullRequestReadiness;
  readonly mount: SessionProjectMount | null;
  readonly controls: BranchControls;
  readonly facts: RequestVerdictFacts | null;
  readonly work: BranchLiveWork;
  readonly entries: ReadonlyArray<ThreadEntry>;
  readonly detail: PrDetail | null;
  readonly view: PullRequestView | null;
  readonly edits: ReadonlyArray<PullRequestEdit>;
  readonly viewError: string | null;
  readonly viewErrorKind: PullRequestFailureKind | null;
  readonly canEdit: boolean;
  readonly request: ReviewerRequest;
  readonly onMutated: () => void;
  readonly onReload: () => void;
  readonly onSelectTab: (tab: BranchTab) => void;
};

const ACTIVITY_LOADING = 'Reading the conversation';

export const PullRequestPage = ({
  session,
  host,
  pr,
  mountId,
  readiness: prReadiness,
  mount,
  controls,
  facts: verdictFacts,
  work,
  entries,
  detail,
  view,
  edits,
  viewError,
  viewErrorKind,
  canEdit,
  request,
  onMutated,
  onReload,
  onSelectTab,
}: PullRequestPageProps) => {
  const sessionId = session.id;
  const port = usePullRequestPort({ sessionId, mountId });
  const { commentsUnread, facts, reviewers } = prReadiness;
  const runs = pullRequestRunsOf({ pr, detail, view });
  const matched = detail !== null && detail.prNumber === pr.number ? detail : null;
  const hostCounts = useMemo(
    () => pullRequestThreadCountsOf({ pr, detail, entries, isWithNotes: false }),
    [detail, entries, pr],
  );
  const box =
    verdictFacts === null
      ? null
      : mergeBoxOf({
          facts: verdictFacts,
          steps: controls.steps,
          runs,
          failingNames: facts.failingChecks,
          isChecksUnread:
            pr.checksUnknown === true ||
            (matched?.checksRead ?? 'ok') !== 'ok' ||
            (view !== null && view.checks.read !== 'ok'),
          reviewers: reviewers.people,
          unresolved: facts.commentsUnresolved,
          unread: commentsUnread,
          conflictPaths: controls.conflictPaths,
          isFitting: controls.isFitting || (pr.mergeable === true && verdictFacts.unpushed === 0),
          canAskAgain: request.kind === 'allowed' && request.canAskAgain,
        });
  const onStop = useBranchWorkStop({ sessionId, checkWork: controls.checkWork, ...work });

  const items = useMemo(
    () =>
      view === null
        ? []
        : pullRequestActivityOf({
            view,
            detail,
            runs,
            threads: { open: hostCounts.open, needYou: hostCounts.needYou },
            entries,
            edits,
          }),
    [detail, edits, entries, hostCounts, runs, view],
  );

  return (
    <div className="@container min-w-0">
      <div
        data-slot="overview-grid"
        className="grid min-w-0 grid-cols-1 gap-section @[880px]:grid-cols-[minmax(0,1fr)_17.5rem]"
      >
        <div className="min-w-0 @[880px]:col-start-2 @[880px]:row-start-1">
          <PullRequestProperties
            sessionId={sessionId}
            mountId={mountId}
            pr={pr}
            view={view}
            port={port}
            request={request}
            reviewers={reviewers}
            isLoaded={matched !== null || view !== null}
            canEdit={canEdit}
            onMutated={onMutated}
          />
        </div>
        <div
          data-slot="reading-column"
          className="flex min-w-0 flex-col gap-section @[880px]:col-start-1 @[880px]:row-start-1 @[880px]:max-w-170"
        >
          {pr.state === 'merged' && (
            <WhatIsLeft session={session} mount={mount} controls={controls} />
          )}
          {pr.state === 'closed' && <ClosedBranch controls={controls} />}
          <MergeBox
            sessionId={sessionId}
            mountId={mountId}
            pr={pr}
            box={box}
            controls={controls}
            isOffline={verdictFacts?.isReachable === false}
            onStop={onStop}
            onOpen={({ tab }) => onSelectTab(tab)}
          />
          <PullRequestDescription
            sessionId={sessionId}
            workspaceId={session.workspaceId}
            pr={pr}
            canEdit={canEdit}
            hostName={REVIEW_SOURCE_LABEL[host]}
            openedAt={view?.createdAt ?? null}
            onSaved={onMutated}
          />
          {view === null && viewError !== null ? (
            <ViewErrorNotice
              workspaceId={session.workspaceId}
              host={host}
              kind={viewErrorKind}
              error={viewError}
              onReload={onReload}
            />
          ) : (
            <SkeletonSwap
              gateKey={`pr-activity:${sessionId}:${pr.number}`}
              isLoaded={view !== null}
              skeleton={<PullRequestActivitySkeleton label={ACTIVITY_LOADING} />}
            >
              {view !== null && mountId === null ? (
                <PullRequestActivity
                  items={items}
                  nouns={PULL_REQUEST_NOUNS[host]}
                  baseBranch={pr.baseBranch}
                  onOpenComments={() => onSelectTab('comments')}
                  onOpenChecks={() => onSelectTab('checks')}
                />
              ) : null}
              {view === null || mountId === null ? null : (
                <Conversation
                  session={session}
                  mountId={mountId}
                  host={host}
                  pr={pr}
                  activity={items}
                  isOffline={verdictFacts?.isReachable === false}
                  onOpenComments={() => onSelectTab('comments')}
                  onOpenChecks={() => onSelectTab('checks')}
                />
              )}
            </SkeletonSwap>
          )}
        </div>
      </div>
    </div>
  );
};
