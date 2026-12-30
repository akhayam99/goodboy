import { extractAuxOutput, getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import {
  PROVIDER_IDS,
  type ProviderId,
  type TaskModelPreference,
  type WorkspaceId,
} from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { useAppStore } from '../../../store';
import { runHelperTask } from '../../../store/slices/providerLimits/runHelperTask';
import { NO_MAIL_READER } from './NO_MAIL_READER';
import { mailReaderModelsOf } from './mailReaderModelsOf';
import type {
  MailReader,
  MailReaderListener,
  MailRunListener,
  MailRunParams,
  MailWorkResult,
} from './mailWorkTypes';

type AnswerParams = { readonly answer: string };

type MailAnswerParse<T> = (params: AnswerParams) => T | null;

type Params<T> = {
  readonly workspaceId: WorkspaceId;
  readonly systemPrompt: string;
  readonly userMessage: string;
  readonly parse: MailAnswerParse<T>;
  readonly skipped?: ReadonlyArray<ProviderId>;
  readonly onReader?: MailReaderListener;
  readonly onRun?: MailRunListener;
  readonly shouldStop?: () => boolean;
};

type AskParams = MailRunParams & {
  readonly model: TaskModelPreference;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

const MAX_PROVIDERS = 3;
const NO_ANSWER = 'No provider gave a usable answer. Try again.';
const STOPPED = 'You stopped it.';

const askOnce = async ({ model, systemPrompt, userMessage, runId }: AskParams): Promise<string> => {
  const result = await runAuxOneShot({
    providerId: model.providerId,
    model: model.model,
    ...(model.effort != null && { effort: model.effort }),
    binary: getDefaultBinary(model.providerId),
    userMessage,
    systemPrompt,
    runId,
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
  skipped = [],
  onReader,
  onRun,
  shouldStop = () => false,
}: Params<T>): Promise<MailWorkResult<{ readonly value: T; readonly readBy: MailReader }>> => {
  const models = mailReaderModelsOf({ state: useAppStore.getState(), workspaceId }).filter(
    ({ providerId }) => !skipped.includes(providerId),
  );
  if (models.length === 0) {
    return { isOk: false, message: NO_MAIL_READER };
  }
  for (const first of models.slice(0, MAX_PROVIDERS)) {
    const reader = { providerId: first.providerId, label: PROVIDER_LABEL[first.providerId] };
    onReader?.(reader);
    const answered = await runHelperTask<T | null>({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: null,
      workspaceId,
      first,
      avoid: () => PROVIDER_IDS.filter((providerId) => providerId !== first.providerId),
      shouldStop,
      run: async ({ providerId, model, effort }) => {
        if (shouldStop()) {
          return null;
        }
        const runId = crypto.randomUUID();
        onRun?.({ runId });
        try {
          const answer = await askOnce({
            model: { providerId, model, ...(effort != null && { effort }) },
            systemPrompt,
            userMessage,
            runId,
          });
          const value = parse({ answer });
          if (value === null) {
            throw new Error('The answer was not in the expected shape.');
          }
          return value;
        } catch (error) {
          if (shouldStop()) {
            return null;
          }
          throw error;
        }
      },
    });
    if (shouldStop()) {
      return { isOk: false, message: STOPPED };
    }
    if (answered.ok && answered.value !== null) {
      return { isOk: true, value: answered.value, readBy: reader };
    }
  }
  return { isOk: false, message: NO_ANSWER };
};
