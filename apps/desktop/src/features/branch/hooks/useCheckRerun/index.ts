import { useCallback, useState, useSyncExternalStore } from 'react';
import { formatError } from '@goodboy/ui';
import type { MountId, PrCheckRun, PullRequestState, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { branchGithubOf } from '../../../../store/slices/github/branchGithubOf';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { getSessionRepo } from '../../../../store/slices/worktrees/getSessionRepo';
import { checkReruns, type CheckRerunPhase } from '../../../integrations/github/checkReruns';
import { actionsJobOf } from '../../../suggestions/signals/actionsJobOf';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly check: PrCheckRun;
  readonly pullRequest: { readonly state: PullRequestState['state'] };
};

type SiblingParams = {
  readonly checks: ReadonlyArray<PrCheckRun>;
  readonly runId: string;
};

export type CheckRerun = {
  readonly canRun: boolean;
  readonly phase: CheckRerunPhase;
  readonly failure: string | null;
  readonly run: () => void;
};

const FAILED: ReadonlySet<PrCheckRun['conclusion']> = new Set<PrCheckRun['conclusion']>([
  'failure',
  'timed_out',
]);

const failedUrlsOf = ({ checks, runId }: SiblingParams): ReadonlyArray<string> =>
  checks.flatMap(({ conclusion, detailsUrl }) =>
    detailsUrl !== null && FAILED.has(conclusion) && actionsJobOf({ detailsUrl })?.runId === runId
      ? [detailsUrl]
      : [],
  );

export const useCheckRerun = ({ sessionId, mountId, check, pullRequest }: Params): CheckRerun => {
  const { detailsUrl } = check;
  const job = actionsJobOf({ detailsUrl });
  const isLive = pullRequest.state !== 'merged' && pullRequest.state !== 'closed';
  const canRun = isLive && job !== null && FAILED.has(check.conclusion);
  const listen = useCallback((onChange: () => void) => checkReruns.listen({ onChange }), []);
  const phase = useSyncExternalStore(listen, () => checkReruns.phaseOf({ url: detailsUrl ?? '' }));
  const [failure, setFailure] = useState<string | null>(null);
  const runId = job?.runId ?? null;

  const run = (): void => {
    const state = useAppStore.getState();
    const repo = getSessionRepo({ get: useAppStore.getState, sessionId, mountId });
    const workspaceId = sessionById(state.sessions, sessionId)?.workspaceId;
    if (runId === null || detailsUrl === null) {
      return;
    }
    if (repo === null || workspaceId === undefined) {
      setFailure('The project of this branch is not in this session any more.');
      return;
    }
    const checks = branchGithubOf({ state, sessionId, mountId })?.detail?.checks ?? [];
    const urls = new Set([detailsUrl, ...failedUrlsOf({ checks, runId })]);
    setFailure(null);
    checkReruns
      .ask({
        urls: [...urls],
        runId,
        mountId,
        cwd: repo.repoRoot,
        workspaceId,
        projectId: repo.projectId,
      })
      .catch((error: unknown) => setFailure(formatError(error)));
  };

  return { canRun, phase, failure, run };
};
