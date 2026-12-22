import type { VoicePrompt } from '@goodboy/core/voice';
import type { TaskModelPreference } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { closeWarmProcess } from './closeWarmProcess';
import type { WarmPool } from './createWarmPool';
import { isWarmable } from './isWarmable';
import { startWarmProcess } from './startWarmProcess';
import type { WarmReply, WarmTiming } from './warmTypes';

export const WARM_ROUND_BUDGET_MS = 8_000;

type Deps = {
  readonly pool: WarmPool;
};

type AskParams = {
  readonly model: TaskModelPreference;
  readonly prompt: VoicePrompt;
  readonly runId: string;
};

export type WarmAnswer =
  | { readonly error: null; readonly text: string; readonly timing: WarmTiming }
  | { readonly error: string };

type FailParams = {
  readonly reason: string;
};

type Last = {
  readonly model: TaskModelPreference;
  readonly systemPrompt: string;
};

type SameParams = {
  readonly first: TaskModelPreference;
  readonly second: TaskModelPreference;
};

const isSameModel = ({ first, second }: SameParams): boolean =>
  first.providerId === second.providerId &&
  first.model === second.model &&
  first.effort === second.effort;

export type VoicePhrase = {
  readonly ask: (params: AskParams) => Promise<WarmAnswer | null>;
  readonly close: () => void;
};

export const createVoicePhrase = ({ pool }: Deps): VoicePhrase => {
  let processId: string | null = null;
  let isDead = false;
  let isClosed = false;
  let hasAnswered = false;
  let last: Last | null = null;
  let answering: TaskModelPreference | null = null;

  const drop = (): void => {
    if (processId !== null) {
      closeWarmProcess({ processId });
      processId = null;
    }
  };

  const fail = ({ reason }: FailParams): null => {
    console.warn(`voice warm round fell back to one-shot: ${reason}`);
    isDead = true;
    drop();
    return null;
  };

  const ask = async ({ model, prompt, runId }: AskParams): Promise<WarmAnswer | null> => {
    if (isDead || isClosed || !isWarmable({ model })) {
      return null;
    }
    if (answering !== null && !isSameModel({ first: answering, second: model })) {
      return null;
    }
    answering = model;
    const begun = Date.now();
    const target = { model, systemPrompt: prompt.systemPrompt };
    last = target;
    try {
      processId ??= (await pool.take(target)) ?? (await startWarmProcess(target));
      if (isClosed) {
        drop();
        return null;
      }
      const startMs = Date.now() - begun;
      const reply = await invokeCommand<WarmReply>('voice_warm_ask', {
        args: {
          processId,
          userMessage:
            hasAnswered && prompt.followUp !== undefined ? prompt.followUp : prompt.userMessage,
          budgetMs: WARM_ROUND_BUDGET_MS,
          runId,
        },
      });
      if (reply.outcome !== 'answered') {
        return fail({ reason: reply.outcome });
      }
      if (reply.isError) {
        isDead = true;
        drop();
        return { error: reply.text === '' ? 'The model answered with an error.' : reply.text };
      }
      hasAnswered = true;
      return {
        error: null,
        text: reply.text,
        timing: { route: 'warm', startMs, firstByteMs: reply.firstByteMs, totalMs: reply.totalMs },
      };
    } catch (error) {
      return fail({ reason: formatError(error) });
    }
  };

  const close = (): void => {
    if (isClosed) {
      return;
    }
    isClosed = true;
    drop();
    if (last !== null) {
      pool.ensure(last);
    }
  };

  return { ask, close };
};
