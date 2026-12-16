import { extractAuxOutput, getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import type { VoiceComplete, VoicePrompt } from '@goodboy/core/voice';
import type { SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import { runHelperTask } from '../providerLimits/runHelperTask';
import type { GetFn, SetFn } from './types';

const VOICE_MODEL_BUDGET_MS = 20_000;

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
  readonly shouldStop: () => boolean;
  readonly onRun: (params: RunStartParams) => void;
};

type RunStartParams = {
  readonly runId: string;
};

type AskParams = {
  readonly model: TaskModelPreference;
  readonly prompt: VoicePrompt;
  readonly runId: string;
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
}: Params): VoiceComplete => {
  const first = selectTaskModel({
    state: get(),
    sessionId,
    workspaceId,
    task: 'voice_coordinator',
  });
  return async ({ prompt }) => {
    const chain = await runHelperTask<string>({
      set,
      get,
      sessionId,
      workspaceId,
      first,
      budgetMs: VOICE_MODEL_BUDGET_MS,
      isPinned: true,
      shouldStop,
      run: ({ ...model }) => {
        const runId = crypto.randomUUID();
        onRun({ runId });
        return askOnce({ model, prompt, runId });
      },
    });
    if (!chain.ok) {
      throw new Error(chain.error);
    }
    return chain.value;
  };
};
