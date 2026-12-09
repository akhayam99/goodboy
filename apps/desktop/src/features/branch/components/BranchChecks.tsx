import { useCallback, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  PULL_REQUEST_NOUNS,
  REVIEW_SOURCE_CAPABILITIES,
  REVIEW_SOURCE_LABEL,
} from '@goodboy/core/review-source';
import { Button, EmptyState, ICON_SIZE, PageColumn } from '@goodboy/ui';
import type { MountId, PrCheckRun, PullRequestHost, SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { hostIconOf } from '../../../shared/components/hostIconOf';
import { openLink } from '../../open/openLink';
import { useAppStore } from '../../../store';
import { branchGithubOf } from '../../../store/slices/github/branchGithubOf';
import { selectedReviewEntryOf } from '../../../store/slices/review-source/activeReviewSource';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { useSessionRepo } from '../../../store/slices/worktrees/useSessionRepo';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { useActionControls } from '../../actions/useActionControls';
import { useGithubConnection } from '../../integrations/github/useGithubConnection';
import { openIntegration } from '../../integrations/openIntegration';
import { ChecksMode } from '../../review/components/ChecksMode';
import { checksViewOf, type ChecksHost, type ChecksHostKind } from '../checksViewOf';
import { useAnalyzedCheck } from '../hooks/useAnalyzedCheck';
import { useHeldCheckGroups } from '../hooks/useHeldCheckGroups';
import { usePullRequestView } from '../hooks/usePullRequestView';
import { hostChecksDescriptionOf } from '../hostChecksDescriptionOf';
import { repoNameOf } from '../repoNameOf';
import { AnalyzedCheckRow } from './AnalyzedCheckRow';
import { ChecksDeniedNotice } from './ChecksDeniedNotice';
import { ChecksFailedNotice } from './ChecksFailedNotice';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId?: MountId | null;
  readonly remoteHost?: PullRequestHost;
};

const HOST_NOUN: Readonly<Record<ChecksHost, string>> = {
  gitlab: 'pipelines',
  bitbucket: 'checks',
};

const CREATE_ACTION_ID = 'pullRequest.create';

const NO_CHECKS: ReadonlyArray<PrCheckRun> = [];

const FAILED_CONCLUSIONS: ReadonlySet<PrCheckRun['conclusion']> = new Set<PrCheckRun['conclusion']>(
  ['failure', 'timed_out', 'cancelled'],
);

export const BranchChecks = ({ sessionId, mountId = null, remoteHost = 'github' }: Props) => {
  const github = useAppStore((s) => branchGithubOf({ state: s, sessionId, mountId }));
  const workspaceId = useAppStore((s) => sessionById(s.sessions, sessionId)?.workspaceId ?? null);
  const refreshSessionPrDetail = useAppStore((s) => s.refreshSessionPrDetail);
  const repo = useSessionRepo({ sessionId, mountId });
  const projectId = repo?.projectId ?? null;
  const hasBinding = useAppStore((s) =>
    workspaceId === null
      ? false
      : (s.workspaceIntegrations[workspaceId] ?? []).some(
          (binding) =>
            binding.provider === 'github' &&
            (binding.projectId === null || binding.projectId === projectId),
        ),
  );
  const connection = useGithubConnection({ workspaceId });
  const host = useAppStore(
    useShallow((s) => {
      const entry = selectedReviewEntryOf({ state: s, sessionId, mountId });
      const kind: ChecksHostKind = entry?.kind ?? 'local';
      return { kind, url: entry?.url ?? null, number: entry?.number ?? null };
    }),
  );
  const canReadChecks = REVIEW_SOURCE_CAPABILITIES[host.kind].canReadChecks;
  const portHost = host.kind === 'gitlab' || host.kind === 'bitbucket' ? host.kind : null;
  const isPortHost = portHost !== null;
  const portView = usePullRequestView({
    sessionId,
    mountId,
    isEnabled: isPortHost && canReadChecks,
    fallbackNumber: host.number,
  });
  const create = useActionControls({
    target: { kind: 'pullRequest', sessionId, mountId, prNumber: null },
  });

  const pr = github?.pr ?? null;
  const detail = github?.detail ?? null;
  const analysisRequest = isPortHost ? portView.view : pr;
  const isChecking = isPortHost ? portView.isLoading : github?.detailLoading === true;
  const prNumber = pr?.number ?? null;
  const hasDetail = detail !== null && detail.prNumber === prNumber;

  useEffect(() => {
    if (prNumber === null || hasDetail) {
      return;
    }
    if (mountId === null) {
      void refreshSessionPrDetail(sessionId);
      return;
    }
    void refreshSessionPrDetail(sessionId, { mountId });
  }, [hasDetail, mountId, prNumber, refreshSessionPrDetail, sessionId]);

  const reloadPortView = portView.reload;
  const checkAgain = useCallback(() => {
    if (isPortHost) {
      reloadPortView();
      return;
    }
    void refreshSessionPrDetail(sessionId, {
      force: true,
      ...(mountId === null ? {} : { mountId }),
    });
  }, [isPortHost, mountId, refreshSessionPrDetail, reloadPortView, sessionId]);

  const view = checksViewOf({
    hostKind: host.kind,
    hostUrl: host.url,
    pr,
    detail,
    isDetailLoading: isChecking,
    detailError: github?.detailError ?? null,
    hasFetchedDetail: (github?.detailFetchedAt ?? null) !== null,
    canReadChecks,
    portChecks: portView.view?.checks ?? null,
    portReadFailure:
      portView.isLoading || portView.view !== null || portView.error === null
        ? null
        : { kind: portView.errorKind === 'denied' ? 'denied' : 'failed', error: portView.error },
  });

  const analyzed = useAnalyzedCheck({ sessionId, mountId: repo?.mountId ?? null });
  const shownChecks = view.kind === 'ready' ? view.checks : NO_CHECKS;
  const heldGroups = useHeldCheckGroups({
    scope: [
      sessionId,
      repo?.mountId ?? mountId ?? '',
      host.kind,
      prNumber ?? host.number ?? '',
    ].join(' '),
    checks: shownChecks,
  });
  const fallbackUrl = pr?.url ?? host.url ?? '';
  const createAction = create.actions.find((action) => action.id === CREATE_ACTION_ID);

  const stateNotice = () => {
    if (view.kind === 'host') {
      const label = REVIEW_SOURCE_LABEL[view.host];
      const HostLogo = hostIconOf({ host: view.host });
      const url = view.url;
      return (
        <EmptyState
          size="page"
          icon={CONCEPT_ICONS.checks}
          title={`No ${label} ${HOST_NOUN[view.host]} here yet`}
          description={hostChecksDescriptionOf({ label, noun: HOST_NOUN[view.host], url })}
          action={
            url === null ? undefined : (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Open on ${label}`}
                onClick={() => openLink({ url, sessionId })}
              >
                <HostLogo size={ICON_SIZE.row} aria-hidden />
                Open
              </Button>
            )
          }
        />
      );
    }
    if (view.kind === 'no-pr' || (pr === null && !isPortHost)) {
      const noun = PULL_REQUEST_NOUNS[remoteHost].long;
      return (
        <EmptyState
          size="page"
          icon={CONCEPT_ICONS.checks}
          title={`No ${noun} yet`}
          description={`Checks run once the ${noun} exists.`}
          action={
            createAction === undefined ? undefined : (
              <Button
                {...actionButtonLookOf({ verb: CREATE_ACTION_ID, variant: 'secondary' })}
                size="sm"
                disabled={createAction.blockedReason !== null}
                onClick={() => create.trigger({ actionId: CREATE_ACTION_ID })}
              >
                {`Create ${noun}`}
              </Button>
            )
          }
        />
      );
    }
    if (view.kind === 'denied') {
      return (
        <ChecksDeniedNotice
          host={portHost ?? 'github'}
          repoName={repoNameOf({ url: pr?.url ?? host.url ?? '' })}
          isTokenBound={connection.mode === 'pat' || hasBinding}
          isChecking={isChecking}
          error={view.error}
          onOpenSettings={() => openIntegration({ tool: portHost ?? 'github' })}
          onCheckAgain={checkAgain}
        />
      );
    }
    if (view.kind === 'failed') {
      return <ChecksFailedNotice isChecking={isChecking} error={view.error} onRetry={checkAgain} />;
    }
    return null;
  };

  const notice = stateNotice();

  return (
    <PageColumn width="column">
      {notice === null ? (
        <ChecksMode
          renderCheckRow={
            analysisRequest === null || repo === null
              ? undefined
              : ({ check, renderRow }) =>
                  FAILED_CONCLUSIONS.has(check.conclusion) ||
                  (analyzed?.name === check.name && analyzed.isPushed) ? (
                    <AnalyzedCheckRow
                      sessionId={sessionId}
                      mountId={repo.mountId}
                      pullRequest={analysisRequest}
                      check={check}
                      url={
                        analyzed?.name === check.name
                          ? analyzed.url
                          : (check.detailsUrl ?? analysisRequest.url)
                      }
                      renderRow={renderRow}
                    />
                  ) : (
                    renderRow({
                      onOpen: () => openLink({ url: check.detailsUrl ?? fallbackUrl, sessionId }),
                    })
                  )
          }
          checks={shownChecks}
          heldGroups={heldGroups}
          fallbackUrl={fallbackUrl}
          host={isPortHost ? host.kind : 'github'}
          isLoading={view.kind === 'loading'}
          onOpenUrl={(url) => openLink({ url, sessionId })}
        />
      ) : (
        <section aria-label="Checks" className="flex flex-col gap-default">
          {notice}
        </section>
      )}
    </PageColumn>
  );
};
