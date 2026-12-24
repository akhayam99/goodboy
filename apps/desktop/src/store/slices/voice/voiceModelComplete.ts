import { extractAuxOutput, getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import type { VoiceComplete, VoicePrompt } from '@goodboy/core/voice';
import type { SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import {
  providersCoolingDown,
  withProviderCooldown,
} from '../../../features/providers/taskModelRouting';
import { runHelperTask } from '../providerLimits/runHelperTask';
import { withCallLimit } from './call/withCallLimit';
import type { GetFn, SetFn } from './types';
import { voiceModelOf } from './voiceModelOf';
import type { VoicePhrase } from './warm/createVoicePhrase';
import type { WarmTiming } from './warm/warmTypes';

const VOICE_MODEL_BUDGET_MS = 45_000;

const SILENT_WINDOW_MS = 3 * 60 * 1000;

const NOBODY_ANSWERED = 'no model answered in time.';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
  readonly shouldStop: () => boolean;
  readonly onRun: (params: RunStartParams) => void;
  readonly phrase?: VoicePhrase;
  readonly onTiming?: (params: TimingParams) => void;
  readonly onAnswered?: (params: AnsweredParams) => void;
  readonly onAttempt?: (params: AnsweredParams) => void;
};

type AnsweredParams = {
  readonly model: TaskModelPreference;
};

type TimingParams = {
  readonly timing: WarmTiming;
};

type RunStartParams = {
  readonly runId: string;
};

type AskParams = {
  readonly model: TaskModelPreference;
  readonly prompt: VoicePrompt;
  readonly runId: string;
};

type LimitedParams = AskParams & {
  readonly isExpired: () => boolean;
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

export const voiceModelComplete = ({
  set,
  get,
  sessionId,
  workspaceId,
  shouldStop,
  onRun,
  phrase,
  onTiming,
  onAnswered,
  onAttempt,
}: Params): VoiceComplete => {
  const first = voiceModelOf({ state: get(), sessionId, workspaceId });
  const answerOf = async ({ model, prompt, runId, isExpired }: LimitedParams): Promise<string> => {
    const warm = phrase === undefined ? null : await phrase.ask({ model, prompt, runId });
    if (isExpired()) {
      throw new Error('The voice call was dropped.');
    }
    if (warm !== null) {
      if (warm.error !== null) {
        throw new Error(warm.error);
      }
      onTiming?.({ timing: warm.timing });
      return warm.text;
    }
    if (shouldStop()) {
      throw new Error('The voice round was stopped.');
    }
    const begun = Date.now();
    const text = await askOnce({ model, prompt, runId });
    if (isExpired()) {
      throw new Error('The voice call was dropped.');
    }
    const totalMs = Date.now() - begun;
    onTiming?.({ timing: { route: 'oneShot', startMs: totalMs, firstByteMs: totalMs, totalMs } });
    return text;
  };
  return async ({ prompt }) => {
    const chain = await runHelperTask<string>({
      set,
      get,
      sessionId,
      workspaceId,
      first,
      budgetMs: VOICE_MODEL_BUDGET_MS,
      shouldStop,
      avoid: () =>
        providersCoolingDown({ cooldowns: get().voiceSilentProviders, nowMs: Date.now() }),
      run: ({ ...model }) => {
        const runId = crypto.randomUUID();
        onRun({ runId });
        onAttempt?.({ model });
        return withCallLimit({
          runId,
          call: ({ isExpired }) => answerOf({ model, prompt, runId, isExpired }),
          onExpired: () => {
            if (shouldStop()) {
              return;
            }
            set((state) => ({
              voiceSilentProviders: withProviderCooldown({
                cooldowns: state.voiceSilentProviders,
                provider: model.providerId,
                cooldownUntilMs: Date.now() + SILENT_WINDOW_MS,
              }),
            }));
          },
        });
      },
    });
    if (!chain.ok) {
      const isSilent = chain.attempts.at(-1)?.failure === 'timeout';
      throw new Error(isSilent ? NOBODY_ANSWERED : chain.error);
    }
    onAnswered?.({ model: chain.model });
    return chain.value;
  };
};
