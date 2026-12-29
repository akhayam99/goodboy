import {
  extractAuxOutput,
  getDefaultBinary,
  providerFlags,
  runAuxOneShot,
} from '@goodboy/core/providers';
import type { VoiceComplete, VoicePrompt } from '@goodboy/core/voice';
import {
  PROVIDER_IDS,
  type SessionId,
  type TaskModelPreference,
  type WorkspaceId,
} from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { mailReaderModelsOf } from '../../../features/mail/work/mailReaderModelsOf';
import { NO_MAIL_READER } from '../../../features/mail/work/NO_MAIL_READER';
import {
  providersCoolingDown,
  withProviderCooldown,
} from '../../../features/providers/taskModelRouting';
import { HelperTaskError } from '../../../features/providers/failure/HelperTaskError';
import type { ProviderStandIn } from '../../../features/providers/failure/providerFailureTypes';
import { runHelperTask } from '../providerLimits/runHelperTask';
import { withCallLimit } from './call/withCallLimit';
import type { GetFn, SetFn } from './types';
import { voiceModelOf } from './voiceModelOf';
import { voiceWorkspaceIdOf } from './voiceWorkspaceIdOf';
import type { VoicePhrase } from './warm/createVoicePhrase';
import type { WarmTiming } from './warm/warmTypes';

const VOICE_MODEL_BUDGET_MS = 45_000;

const SILENT_WINDOW_MS = 3 * 60 * 1000;

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
  readonly shouldStop: () => boolean;
  readonly isMailRead?: () => boolean;
  readonly onRun: (params: RunStartParams) => void;
  readonly phrase?: VoicePhrase;
  readonly onTiming?: (params: TimingParams) => void;
  readonly onAnswered?: (params: AnsweredParams) => void;
  readonly onAttempt?: (params: AnsweredParams) => void;
  readonly onStandIn?: (params: StandInParams) => void;
};

type StandInParams = {
  readonly standIn: ProviderStandIn;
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

type ProviderParams = Pick<TaskModelPreference, 'providerId'>;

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
  return extractAuxOutput({ providerId: model.providerId, stdout: result.stdout }).text;
};

export const voiceModelComplete = ({
  set,
  get,
  sessionId,
  workspaceId,
  shouldStop,
  isMailRead = () => false,
  onRun,
  phrase,
  onTiming,
  onAnswered,
  onAttempt,
  onStandIn,
}: Params): VoiceComplete => {
  const usual = voiceModelOf({ state: get(), sessionId, workspaceId });
  const hasNoTools = ({ providerId }: ProviderParams): boolean =>
    providerFlags({ id: providerId }).canRunWithoutTools;
  const firstOf = (): TaskModelPreference => {
    if (!isMailRead() || hasNoTools(usual)) {
      return usual;
    }
    const readerOf = voiceWorkspaceIdOf({ state: get(), sessionId, workspaceId });
    const reader =
      readerOf === null
        ? undefined
        : mailReaderModelsOf({ state: get(), workspaceId: readerOf })[0];
    if (reader === undefined) {
      throw new Error(NO_MAIL_READER);
    }
    return reader;
  };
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
      first: firstOf(),
      budgetMs: VOICE_MODEL_BUDGET_MS,
      shouldStop,
      isStandInShown: onStandIn !== undefined,
      avoid: () => [
        ...providersCoolingDown({ cooldowns: get().voiceSilentProviders, nowMs: Date.now() }),
        ...(isMailRead() ? PROVIDER_IDS.filter((providerId) => !hasNoTools({ providerId })) : []),
      ],
      run: async ({ ...model }) => {
        if (isMailRead() && !hasNoTools(model)) {
          throw new Error(NO_MAIL_READER);
        }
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
      throw new HelperTaskError({ failure: chain.failure });
    }
    if (chain.standIn !== null) {
      onStandIn?.({ standIn: chain.standIn });
    }
    onAnswered?.({ model: chain.model });
    return chain.value;
  };
};
