import { extractAuxOutput, getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import { PROVIDER_IDS, type TaskModelPreference, type WorkspaceId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { useAppStore } from '../../../store';
import { runHelperTask } from '../../../store/slices/providerLimits/runHelperTask';
import { mailReaderModelsOf } from './mailReaderModelsOf';
import type { MailReader, MailReaderListener, MailWorkResult } from './mailWorkTypes';

type AnswerParams = { readonly answer: string };

type MailAnswerParse<T> = (params: AnswerParams) => T | null;

type Params<T> = {
  readonly workspaceId: WorkspaceId;
  readonly systemPrompt: string;
  readonly userMessage: string;
  readonly parse: MailAnswerParse<T>;
  readonly onReader?: MailReaderListener;
};

type AskParams = {
  readonly model: TaskModelPreference;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

const MAX_PROVIDERS = 3;
const NO_READER =
  'No connected provider can read a mail without tools. Connect Claude, Copilot or OpenCode.';
const NO_ANSWER = 'No provider gave a usable answer. Try again.';

const askOnce = async ({ model, systemPrompt, userMessage }: AskParams): Promise<string> => {
  const result = await runAuxOneShot({
    providerId: model.providerId,
    model: model.model,
    ...(model.effort != null && { effort: model.effort }),
    binary: getDefaultBinary(model.providerId),
    userMessage,
    systemPrompt,
    runId: crypto.randomUUID(),
    invokeFn: invokeCommand,
  });
  if ((result.exitCode ?? 0) !== 0) {
    throw new Error(`The model call ended with exit ${result.exitCode}.`);
  }
  const output = extractAuxOutput({ providerId: model.providerId, stdout: result.stdout });
  if (output.isError) {
    throw new Error(output.errorMessage ?? 'The model answered with an error.');
  }
  return output.text;
};

export const readMailAnswer = async <T>({
  workspaceId,
  systemPrompt,
  userMessage,
  parse,
  onReader,
}: Params<T>): Promise<MailWorkResult<{ readonly value: T; readonly readBy: MailReader }>> => {
  const models = mailReaderModelsOf({ state: useAppStore.getState(), workspaceId });
  if (models.length === 0) {
    return { isOk: false, message: NO_READER };
  }
  for (const first of models.slice(0, MAX_PROVIDERS)) {
    const reader = { providerId: first.providerId, label: PROVIDER_LABEL[first.providerId] };
    onReader?.(reader);
    const answered = await runHelperTask<T>({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: null,
      workspaceId,
      first,
      avoid: () => PROVIDER_IDS.filter((providerId) => providerId !== first.providerId),
      run: async ({ providerId, model, effort }) => {
        const answer = await askOnce({
          model: { providerId, model, ...(effort != null && { effort }) },
          systemPrompt,
          userMessage,
        });
        const value = parse({ answer });
        if (value === null) {
          throw new Error('The answer was not in the expected shape.');
        }
        return value;
      },
    });
    if (answered.ok) {
      return { isOk: true, value: answered.value, readBy: reader };
    }
  }
  return { isOk: false, message: NO_ANSWER };
};
