import { extractAuxOutput, getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import {
  askVoiceCoordinator,
  type VoiceCompleteParams,
  type VoicePrompt,
} from '@goodboy/core/voice';
import type { TaskModelPreference } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { voiceCatalogOf } from '../../../features/voice/voiceCatalogOf';
import { voiceScreenOf } from '../../../features/voice/voiceScreenOf';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import { runHelperTask } from '../providerLimits/runHelperTask';
import { sessionById } from '../sessions/sessionIndex';
import type { CoordinateParams, GetFn, SetFn } from './types';
import type { UtteranceRoute } from './utteranceRoute';

const COORDINATOR_KEY = 'voice-coordinator';
const COORDINATOR_BUDGET_MS = 20_000;

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
};

type AskParams = {
  readonly model: TaskModelPreference;
  readonly prompt: VoicePrompt;
  readonly runId: string;
};

type CancelParams = {
  readonly runId: string | null;
};

const askOnce = async ({ model, prompt, runId }: AskParams): Promise<string> => {
  const result = await runAuxOneShot({
    providerId: model.providerId,
    model: model.model,
    ...(model.effort != null && { effort: model.effort }),
    binary: getDefaultBinary(model.providerId),
    userMessage: prompt.userMessage,
    systemPrompt: prompt.systemPrompt,
    runId,
    invokeFn: invokeCommand,
  });
  if ((result.exitCode ?? 0) !== 0) {
    throw new Error(result.stderr.trim() === '' ? `exit ${result.exitCode}` : result.stderr);
  }
  const output = extractAuxOutput({ providerId: model.providerId, stdout: result.stdout });
  if (output.isError) {
    throw new Error(output.errorMessage ?? 'The model answered with an error.');
  }
  return output.text;
};

const cancelRun = ({ runId }: CancelParams): void => {
  if (runId === null) {
    return;
  }
  void Promise.resolve(invokeCommand('summarize_cancel', { runId })).catch((error: unknown) =>
    console.warn(`voice coordinator cancel failed: ${formatError(error)}`),
  );
};

export const coordinateUtterance = ({ set, get, latest }: Deps) => {
  let activeRunId: string | null = null;
  return async ({ text, language, ports }: CoordinateParams): Promise<UtteranceRoute> => {
    const claim = latest.claim({ key: COORDINATOR_KEY });
    cancelRun({ runId: activeRunId });
    activeRunId = null;
    const state = get();
    const sessionId = ports.readScreen().sessionId;
    const workspaceId =
      sessionId === null ? null : (sessionById(state.sessions, sessionId)?.workspaceId ?? null);
    const input = {
      catalog: voiceCatalogOf({ commands: ports.commands }),
      screen: voiceScreenOf({ state, sessionId }),
      utterance: text,
      language,
    };
    const first = selectTaskModel({ state, sessionId, workspaceId, task: 'voice_coordinator' });
    const complete = async ({ prompt }: VoiceCompleteParams): Promise<string> => {
      const chain = await runHelperTask({
        set,
        get,
        sessionId,
        workspaceId,
        first,
        budgetMs: COORDINATOR_BUDGET_MS,
        shouldStop: () => !claim.isCurrent(),
        run: ({ ...model }) => {
          const runId = crypto.randomUUID();
          activeRunId = runId;
          return askOnce({ model, prompt, runId });
        },
      });
      if (!chain.ok) {
        throw new Error(chain.error);
      }
      return chain.value;
    };
    try {
      const answer = await askVoiceCoordinator({ input, complete });
      if (!claim.isCurrent()) {
        return { kind: 'stale' };
      }
      if (answer.kind !== 'plan') {
        return answer;
      }
      return {
        kind: 'steps',
        steps: answer.steps.map((step) => ({ commandId: step.command, args: step.args })),
      };
    } catch (error) {
      return claim.isCurrent() ? { kind: 'failed', reason: formatError(error) } : { kind: 'stale' };
    } finally {
      if (claim.isCurrent()) {
        activeRunId = null;
      }
    }
  };
};
