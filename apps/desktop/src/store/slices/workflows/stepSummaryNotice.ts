import type { Agent, SessionId } from '@goodboy/types';
import type { GetFn } from './types';

const stepSummaryNoticeKey = ({ sessionId }: { readonly sessionId: SessionId }): string =>
  `step-summary-degraded:${sessionId}`;

type FailedParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agent: Agent;
  readonly line: string;
};

export const notifyStepSummaryFailed = ({ get, sessionId, agent, line }: FailedParams): void => {
  void get().emitNotification({
    kind: 'summarizer-degraded',
    severity: 'warning',
    title: 'Step summary unavailable',
    body: `${line} The output of ${agent.name} was carried over unsummarized.`,
    sessionId,
    coalesceKey: stepSummaryNoticeKey({ sessionId }),
    isOnce: true,
  });
};

type ResolveParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

export const resolveStepSummaryNotice = ({ get, sessionId }: ResolveParams): void => {
  const degraded = get().stepSummaryDegraded;
  const hasDegraded = (get().sessionPhaseRuns[sessionId] ?? []).some(
    (agent) => degraded[agent.id] === true,
  );
  if (hasDegraded) {
    return;
  }
  void get().resolveNotifications([stepSummaryNoticeKey({ sessionId })]);
};
