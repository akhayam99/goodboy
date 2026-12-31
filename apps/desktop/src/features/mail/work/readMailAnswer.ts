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
import { withinLimit } from '../../commands/answers/withinLimit';
import { NO_MAIL_READER } from './NO_MAIL_READER';
import { mailReaderModelsOf } from './mailReaderModelsOf';
import { NOT_TOLD } from './NOT_TOLD';
import { usageSpendOf, type UsageSpend } from './usageSpendOf';
import type {
  MailReader,
  MailReaderListener,
  MailRunListener,
  MailRunParams,
  MailWorkResult,
} from './mailWorkTypes';

type AnswerParams = { readonly answer: string };

type MailAnswerParse<T> = (params: AnswerParams) => T | null;

type SpendParams = { readonly spend: UsageSpend };

type TimeLimit = {
  readonly endsAt: number;
  readonly onTimeUp: MailRunListener;
};

type Params<T> = {
  readonly workspaceId: WorkspaceId;
  readonly systemPrompt: string;
  readonly userMessage: string;
  readonly parse: MailAnswerParse<T>;
  readonly refusalOf?: MailAnswerParse<string>;
  readonly skipped?: ReadonlyArray<ProviderId>;
  readonly onReader?: MailReaderListener;
  readonly onRun?: MailRunListener;
  readonly onSpend?: (params: SpendParams) => void;
  readonly limit?: TimeLimit;
  readonly shouldStop?: () => boolean;
};

type AskParams = MailRunParams & {
  readonly model: TaskModelPreference;
  readonly systemPrompt: string;
  readonly userMessage: string;
  readonly onSpend: (params: SpendParams) => void;
};

const MAX_PROVIDERS = 3;
const TOO_LATE = 'No answer came in time. Try again.';
const NO_ANSWER = 'No provider gave a usable answer. Try again.';
const STOPPED = 'You stopped it.';

const askOnce = async ({
  model,
  systemPrompt,
  userMessage,
  runId,
  onSpend,
}: AskParams): Promise<string> => {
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
  onSpend({
    spend: usageSpendOf({
      providerId: model.providerId,
      model: model.model,
      usage: output.usage,
    }),
  });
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
  refusalOf = () => null,
  skipped = [],
  onReader,
  onRun,
  onSpend,
  limit,
  shouldStop = () => false,
}: Params<T>): Promise<MailWorkResult<{ readonly value: T; readonly readBy: MailReader }>> => {
  const models = mailReaderModelsOf({ state: useAppStore.getState(), workspaceId }).filter(
    ({ providerId }) => !skipped.includes(providerId),
  );
  if (models.length === 0) {
    return { isOk: false, message: NO_MAIL_READER };
  }
  let isTimeUp = false;
  const refusals: Array<string | null> = [];
  const isOver = (): boolean => isTimeUp || shouldStop();
  for (const first of models.slice(0, MAX_PROVIDERS)) {
    const leftMs = limit === undefined ? undefined : limit.endsAt - Date.now();
    if (leftMs !== undefined && leftMs <= 0) {
      return { isOk: false, message: TOO_LATE };
    }
    const reader = { providerId: first.providerId, label: PROVIDER_LABEL[first.providerId] };
    onReader?.(reader);
    let refusal: string | null = null;
    const answered = await runHelperTask<T | null>({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: null,
      workspaceId,
      first,
      avoid: () => PROVIDER_IDS.filter((providerId) => providerId !== first.providerId),
      shouldStop: isOver,
      ...(leftMs !== undefined && { budgetMs: leftMs }),
      run: async ({ providerId, model, effort }) => {
        isTimeUp = limit !== undefined && Date.now() >= limit.endsAt;
        if (isOver()) {
          return null;
        }
        const runId = crypto.randomUUID();
        onRun?.({ runId });
        let spend = NOT_TOLD;
        refusal = null;
        try {
          const inTime: Array<string> = [];
          const asked = askOnce({
            model: { providerId, model, ...(effort != null && { effort }) },
            systemPrompt,
            userMessage,
            runId,
            onSpend: ({ spend: told }) => {
              spend = told;
            },
          }).then((answer) => inTime.push(answer));
          await (limit === undefined
            ? asked
            : withinLimit({ read: asked, limitMs: limit.endsAt - Date.now() }));
          const [answer] = inTime;
          if (answer === undefined) {
            isTimeUp = true;
            limit?.onTimeUp({ runId });
            return null;
          }
          const value = parse({ answer });
          if (value === null) {
            refusal = refusalOf({ answer });
            throw new Error('The answer was not in the expected shape.');
          }
          return value;
        } catch (error) {
          if (isOver()) {
            return null;
          }
          throw error;
        } finally {
          onSpend?.({ spend });
        }
      },
    });
    if (shouldStop()) {
      return { isOk: false, message: STOPPED };
    }
    if (isOver()) {
      return { isOk: false, message: TOO_LATE };
    }
    if (answered.ok && answered.value !== null) {
      return { isOk: true, value: answered.value, readBy: reader };
    }
    refusals.push(refusal);
  }
  const [reason = null] = refusals;
  const isSameReason = refusals.every((refusal) => refusal === reason);
  return { isOk: false, message: isSameReason && reason !== null ? reason : NO_ANSWER };
};
