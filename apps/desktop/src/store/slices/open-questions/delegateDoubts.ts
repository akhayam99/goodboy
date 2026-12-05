import { doubtsOfLevel, type AutoLevel } from '@goodboy/core/auto';
import type { Agent, OpenQuestion, SessionId } from '@goodboy/types';
import { delegateRoutingOf } from '../../../features/context/delegateRoutingOf';
import { canDelegateQuestion, questionDelegates } from '../../../features/context/questionDelegate';
import { runLevelOf } from '../../../features/workflows/runAutonomy';
import { tauriDatabase } from '../../../shared/lib/db';
import { readAutoLevel } from '../../runtime/auto/level/readAutoLevel';
import { selectResolution } from '../../runtime/models/selectResolution';
import type { GetFn, SliceDeps } from '../../slice-types';
import { sessionById } from '../sessions/sessionIndex';
import type { QuestionDelegateOutcome, QuestionDelegateRequest } from './spawnQuestionDelegates';

export type DelegateDoubtsParams = {
  readonly sessionId: SessionId;
};

type AskerParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly question: OpenQuestion;
};

const askerOf = ({ agents, question }: AskerParams): Agent | null =>
  question.createdByAgentId == null
    ? null
    : (agents.find((agent) => agent.id === question.createdByAgentId) ?? null);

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
    return runLevelOf({ autoRun: run.autoRun, autonomy: run.rulesSnapshot?.autonomy });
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
      const asker = askerOf({ agents, question });
      if (!canDelegateQuestion({ asker })) {
        continue;
      }
      const doubts = doubtsOfLevel({ level: await askerLevelOf({ get, sessionId, asker }) });
      if (doubts === 'user') {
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
