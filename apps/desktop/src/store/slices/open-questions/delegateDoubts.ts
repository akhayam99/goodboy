import { levelGateOf, type AutoLevel } from '@goodboy/core/auto';
import { formatError } from '@goodboy/ui';
import { LEGACY_SNAPSHOT_AUTONOMY, type Agent, type SessionId } from '@goodboy/types';
import { delegateRoutingOf } from '../../../features/context/delegateRoutingOf';
import { canDelegateQuestion, questionDelegates } from '../../../features/context/questionDelegate';
import { runLevelOf } from '../../../features/workflows/runAutonomy';
import { tauriDatabase } from '../../../shared/lib/db';
import { readAutoLevel } from '../../runtime/auto/level/readAutoLevel';
import { selectResolution } from '../../runtime/models/selectResolution';
import type { GetFn, SliceDeps } from '../../slice-types';
import { sessionById } from '../sessions/sessionIndex';
import { questionAskerOf } from './questionAskerOf';
import type { QuestionDelegateOutcome, QuestionDelegateRequest } from './spawnQuestionDelegates';

export type DelegateDoubtsParams = {
  readonly sessionId: SessionId;
};

type LevelParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly asker: Agent | null;
};

const askerLevelOf = async ({ get, sessionId, asker }: LevelParams): Promise<AutoLevel> => {
  const runId = asker?.workflowRunId;
  const run =
    runId == null
      ? undefined
      : sessionById(get().sessions, sessionId)?.workflowRuns.find(
          (candidate) => candidate.id === runId,
        );
  if (run !== undefined) {
    return runLevelOf({
      autoRun: run.autoRun,
      autonomy:
        run.rulesSnapshot === undefined
          ? undefined
          : (run.rulesSnapshot.autonomy ?? LEGACY_SNAPSHOT_AUTONOMY),
    });
  }
  return readAutoLevel({ db: tauriDatabase, target: { sessionId } });
};

export const delegateDoubts = ({ get }: SliceDeps) => {
  return async ({
    sessionId,
  }: DelegateDoubtsParams): Promise<ReadonlyArray<QuestionDelegateOutcome>> => {
    const agents = get().sessionPhaseRuns[sessionId] ?? [];
    const fresh = (get().sessionOpenQuestions[sessionId] ?? []).filter(
      (question) =>
        question.status === 'open' &&
        questionDelegates({ agents, questionId: question.id }).length === 0,
    );
    const requests: QuestionDelegateRequest[] = [];
    for (const question of fresh) {
      const asker = questionAskerOf({ agents, question });
      if (!canDelegateQuestion({ asker })) {
        continue;
      }
      const level = await askerLevelOf({ get, sessionId, asker }).catch((error: unknown) => {
        void get().emitNotification({
          kind: 'agent-auto-spawn',
          severity: 'warning',
          title: "Couldn't hand this question to an agent",
          body: `${question.text} stays open. Answer it yourself or hand it over again. ${formatError(error)}`,
          sessionId,
          coalesceKey: `question-delegate:${question.id}`,
        });
        return null;
      });
      if (level === null) {
        continue;
      }
      const doubts = levelGateOf({ level, decision: { kind: 'product' } });
      if (doubts === 'ask') {
        continue;
      }
      const routing = delegateRoutingOf({
        resolution: selectResolution({
          state: get(),
          sessionId,
          slot: { kind: 'task', id: 'question_delegate' },
        }),
      });
      requests.push({ question, hints: '', ...routing, canAskUser: doubts === 'agentFirst' });
    }
    if (requests.length === 0) {
      return [];
    }
    return get().spawnQuestionDelegates({ sessionId, requests });
  };
};
