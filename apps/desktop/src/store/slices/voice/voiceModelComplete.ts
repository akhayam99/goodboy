import { extractAuxOutput, getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import type { VoiceComplete, VoicePrompt } from '@goodboy/core/voice';
import {
  PROVIDER_IDS,
  type SessionId,
  type TaskModelPreference,
  type WorkspaceId,
} from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { mailReaderModelsOf } from '../../../features/mail/work/mailReaderModelsOf';
import {
  providersCoolingDown,
  withProviderCooldown,
} from '../../../features/providers/taskModelRouting';
import { type MayRead, mayReadOf } from '../../../features/voice/privateReads/mayReadOf';
import { noReaderLineOf } from '../../../features/voice/privateReads/noReaderLineOf';
import { PRIVATE_READS } from '../../../features/voice/privateReads/PRIVATE_READS';
import type { PrivateReadId } from '../../../features/voice/privateReads/privateReadTypes';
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
  readonly privateReads?: () => ReadonlyArray<PrivateReadId>;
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

type FirstParams = { readonly mayRead: MayRead };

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
  privateReads = () => [],
  onRun,
  phrase,
  onTiming,
  onAnswered,
  onAttempt,
  onStandIn,
}: Params): VoiceComplete => {
  const usual = voiceModelOf({ state: get(), sessionId, workspaceId });
  const firstOf = ({ mayRead }: FirstParams): TaskModelPreference => {
    const isOrderShown = privateReads().some((id) => PRIVATE_READS[id].consent !== null);
    if (!isOrderShown && mayRead(usual)) {
      return usual;
    }
    const readerOf = voiceWorkspaceIdOf({ state: get(), sessionId, workspaceId });
    const reader =
      readerOf === null
        ? undefined
        : mailReaderModelsOf({ state: get(), workspaceId: readerOf }).find(mayRead);
    if (reader === undefined) {
      throw new Error(noReaderLineOf({ reads: privateReads() }));
    }
    return reader.providerId === usual.providerId ? usual : reader;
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
  const readRule = (): Promise<MayRead> =>
    mayReadOf({
      reads: privateReads(),
      loadSetting: ({ settingKey }) => get().loadSetting(settingKey),
    });
  return async ({ prompt }) => {
    const mayRead = await readRule();
    const chain = await runHelperTask<string>({
      set,
      get,
      sessionId,
      workspaceId,
      first: firstOf({ mayRead }),
      budgetMs: VOICE_MODEL_BUDGET_MS,
      shouldStop,
      isStandInShown: onStandIn !== undefined,
      avoid: () => [
        ...providersCoolingDown({ cooldowns: get().voiceSilentProviders, nowMs: Date.now() }),
        ...PROVIDER_IDS.filter((providerId) => !mayRead({ providerId })),
      ],
      run: async ({ ...model }) => {
        const mayStillRead = await readRule();
        if (!mayStillRead(model)) {
          throw new Error(noReaderLineOf({ reads: privateReads() }));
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
