import type { CalendarRange, SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { branchGithubOf } from '../github/branchGithubOf';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import type { AnswerRefresh } from '../../../features/commands/answer';
import { listCalendarEvents } from '../../../features/calendar/listCalendarEvents';
import { answerRefreshKeyOf } from './answerRefreshKeyOf';
import { patchStep } from './patchStep';
import { stepOf } from './stepOf';
import type { GetFn, RefreshAnswerParams, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
};

type FetchParams = {
  readonly get: GetFn;
  readonly refresh: AnswerRefresh;
};

type SessionParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

const refreshSessionPrOf = async ({ get, sessionId }: SessionParams): Promise<void> => {
  await get().refreshSessionPr(sessionId);
  await get().refreshSessionPrDetail(sessionId, { force: true });
  const error = branchGithubOf({ state: get(), sessionId })?.error ?? null;
  if (error !== null) {
    throw new Error(error);
  }
};

type CalendarParams = {
  readonly get: GetFn;
  readonly range: CalendarRange;
};

const loadCalendarOf = async ({ get, range }: CalendarParams): Promise<void> => {
  await get().loadCalendarEvents({ range, listEvents: listCalendarEvents });
  const error = get().calendarEventsError;
  if (error !== null) {
    throw new Error(error);
  }
};

const fetchAgain = async ({ get, refresh }: FetchParams): Promise<void> => {
  const { workspaceId, sessionIds, calendar } = refresh;
  const results = await Promise.allSettled([
    ...(calendar === undefined ? [] : [loadCalendarOf({ get, range: calendar })]),
    ...(workspaceId === null ? [] : [get().refreshTrackerItems({ workspaceId })]),
    ...sessionIds.map((sessionId) => refreshSessionPrOf({ get, sessionId })),
  ]);
  const reasons: ReadonlyArray<unknown> = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (reasons.length > 0) {
    throw reasons[0];
  }
};

export const refreshAnswer =
  ({ set, get, latest }: Deps) =>
  async ({ planId, stepIndex, ports }: RefreshAnswerParams): Promise<void> => {
    const step = stepOf({ get, planId, index: stepIndex });
    const outcome = step?.outcome ?? null;
    const refresh = outcome !== null && outcome.isOk ? (outcome.answer?.refresh ?? null) : null;
    const command = ports.commands.find((candidate) => candidate.id === step?.commandId);
    if (step === null || step.resolved === null || refresh === null || command === undefined) {
      return;
    }
    const key = answerRefreshKeyOf({ planId, stepIndex });
    const args = step.resolved;
    set({ voiceAnswerRefresh: { key, isRunning: true, error: null } });
    const claim = latest.claim({ key });
    try {
      await fetchAgain({ get, refresh });
      const next = await command.run({ args, env: ports.env });
      if (!claim.isCurrent()) {
        return;
      }
      if (!next.isOk || next.answer === undefined) {
        set({ voiceAnswerRefresh: { key, isRunning: false, error: "Couldn't refresh" } });
        return;
      }
      patchStep({ set, planId, index: stepIndex, patch: { outcome: next } });
      set({ voiceAnswerRefresh: null });
    } catch (error) {
      if (!claim.isCurrent()) {
        return;
      }
      set({
        voiceAnswerRefresh: {
          key,
          isRunning: false,
          error: `Couldn't refresh: ${formatError(error)}`,
        },
      });
    }
  };
