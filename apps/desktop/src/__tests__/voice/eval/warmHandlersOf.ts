import type { RoundTiming } from './loopEvalTypes';
import type { WarmCli } from './createWarmCli';

export type WarmRound = {
  readonly timing: RoundTiming;
  readonly failure: string | null;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly chars: number;
};

type Params = {
  readonly warm: WarmCli;
  readonly onRound?: (round: WarmRound) => void;
};

type StartCall = {
  readonly args: { readonly systemPrompt: string };
};

type AskCall = {
  readonly args: {
    readonly processId: string;
    readonly userMessage: string;
    readonly budgetMs: number;
    readonly runId?: string | null;
  };
};

type CloseCall = {
  readonly processId: string;
};

type CancelCall = {
  readonly runId: string;
};

export type WarmHandlers = {
  readonly voice_warm_start: (call: StartCall) => { readonly processId: string };
  readonly voice_warm_ask: (call: AskCall) => Promise<unknown>;
  readonly voice_warm_close: (call: CloseCall) => null;
  readonly voice_warm_cancel: (call: CancelCall) => null;
};

type FailureParams = {
  readonly outcome: string;
  readonly isError: boolean;
  readonly text: string;
};

const SPARE_GAP_MS = 50;

const failureOf = ({ outcome, isError, text }: FailureParams): string | null => {
  if (outcome !== 'answered') {
    return `warm ask ${outcome}`;
  }
  if (isError) {
    return `warm ask error: ${text === '' ? 'no detail' : text}`;
  }
  return text.trim() === '' ? 'warm ask came back empty' : null;
};

export const warmHandlersOf = ({ warm, onRound }: Params): WarmHandlers => {
  const startedAt = new Map<
    string,
    { readonly at: number; readonly ms: number; readonly promptChars: number }
  >();
  const asked = new Set<string>();
  return {
    voice_warm_start: ({ args }: StartCall) => {
      const began = Date.now();
      const processId = warm.start({ systemPrompt: args.systemPrompt });
      startedAt.set(processId, {
        at: Date.now(),
        ms: Date.now() - began,
        promptChars: args.systemPrompt.length,
      });
      return { processId };
    },
    voice_warm_ask: async ({ args }: AskCall) => {
      const isFirst = !asked.has(args.processId);
      asked.add(args.processId);
      const began = startedAt.get(args.processId);
      const isOnDemand = isFirst && began !== undefined && Date.now() - began.at < SPARE_GAP_MS;
      const askedAt = Date.now();
      const reply = await warm.ask({
        processId: args.processId,
        userMessage: args.userMessage,
        budgetMs: args.budgetMs,
        runId: args.runId ?? null,
      });
      const failure = failureOf({
        outcome: reply.outcome,
        isError: reply.isError,
        text: reply.text,
      });
      onRound?.({
        timing: {
          startMs: isOnDemand ? (began?.ms ?? 0) : 0,
          firstByteMs: reply.firstByteMs,
          totalMs: reply.totalMs,
        },
        failure,
        startedAt: askedAt,
        endedAt: Date.now(),
        chars: args.userMessage.length + (isFirst ? (began?.promptChars ?? 0) : 0),
      });
      return failure === null || reply.outcome !== 'answered'
        ? reply
        : { ...reply, isError: true, text: reply.text === '' ? failure : reply.text };
    },
    voice_warm_close: ({ processId }: CloseCall) => {
      warm.close({ processId });
      return null;
    },
    voice_warm_cancel: ({ runId }: CancelCall) => {
      warm.cancel({ runId });
      return null;
    },
  };
};
