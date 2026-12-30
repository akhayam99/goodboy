import type { OnceWords } from '@goodboy/core/permissions';
import type { AgentId, IsoDateTime, ProviderRunId, SessionId } from '@goodboy/types';
import { askReader } from '../../../shared/platform/askReader';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import { askBatchAfterAnswer } from './askBatchAfterAnswer';
import { heldDenialFiles } from './heldDenialFiles';
import { heldOnceAllowsOf } from './heldOnceAllowsOf';
import { NO_RESOLVED_ASKS } from './noResolvedAsks';
import { onceGrantFor } from './onceGrantFor';
import { onceLimitsOf } from './onceLimitsOf';
import { onceRefusalOf } from './onceRefusalOf';
import { recordPermissionDecision } from './recordPermissionDecision';
import type { GetFn } from './types';
import { withHeldAnswers } from './withHeldAnswers';
import { permissionRowOf } from './permissionRowOf';

type Params = {
  sessionId: SessionId;
  agentId: AgentId;
  toolUseId: string;
  toolName: string;
  input: unknown;
  runId: ProviderRunId;
};

type PromptParams = {
  readonly toolName: string;
  readonly words: OnceWords;
};

const continuePromptOf = ({ toolName, words }: PromptParams): string => {
  if (words.isForTurn) {
    return `Permission for ${words.subject} is granted until this turn ends. Continue where you stopped.`;
  }
  const noun = askReader().actionNounOf({ toolName });
  if (noun === 'edit') {
    return 'Permission for exactly that edit is granted. Make the same change again, with the same text, letter by letter: another one needs a new permission. Then continue where you stopped.';
  }
  const what = noun === 'command' ? 'that exact command' : `that exact ${noun}`;
  return `Permission for ${what} is granted for this one call. Continue where you stopped.`;
};

export const allowAndContinue = (get: GetFn) => {
  return async ({
    sessionId,
    agentId,
    toolUseId,
    toolName,
    input,
    runId,
  }: Params): Promise<void> => {
    const limits = onceLimitsOf({ state: get(), sessionId, agentId, runId });
    const grant = onceGrantFor({ state: get(), sessionId, agentId, runId, toolName, input });
    const refusal = onceRefusalOf({ state: get(), sessionId, agentId, toolName, input });
    if (grant === null || refusal !== null) {
      throw new Error(refusal ?? "This request can't be allowed.");
    }
    const words = askReader().onceWordsOf({ toolName, input, limits });
    let isAnswered = false;
    const answer = () => {
      if (isAnswered) {
        return;
      }
      isAnswered = true;
      const now = new Date().toISOString() as IsoDateTime;
      get().appendTurnEvent(agentId, sessionId, {
        kind: 'permission_decision',
        runId,
        toolUseId,
        decision: 'allow',
        scope: 'once',
        ruleId: null,
        decidedBy: 'user',
        at: now,
      });
      void recordPermissionDecision({
        get,
        sessionId,
        agentId,
        runId,
        toolUseId,
        toolName,
        decision: 'allow',
        ruleId: null,
        decidedAt: now,
      });
    };
    const { isWaiting, held } = askBatchAfterAnswer({
      transcripts: get().transcripts,
      agentId,
      toolUseId,
    });
    if (isWaiting) {
      answer();
      return;
    }
    const files = heldDenialFiles.of({ held });
    throwIfRefused({
      result: await get().sendTurn({
        sessionId,
        agentId,
        content: withHeldAnswers({
          held,
          prompt: continuePromptOf({ toolName, words }),
        }),
        permissionOnceAllows: [
          ...heldOnceAllowsOf({ state: get(), sessionId, agentId, held }),
          grant,
        ],
        resolvedAsks: NO_RESOLVED_ASKS,
        onStarted: answer,
        ...(files.length > 0 && { attachments: files }),
        ...permissionRowOf({ held }),
      }),
    });
    answer();
    heldDenialFiles.forget({ held });
  };
};
