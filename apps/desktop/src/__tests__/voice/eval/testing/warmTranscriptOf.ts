import type { EvalModelPrompt } from '../loopEvalTypes';
import type { WarmStartArgs } from '../warmStart';

type Params = {
  readonly answer: (prompt: EvalModelPrompt) => Promise<string>;
};

type StartCall = {
  readonly args: WarmStartArgs;
};

type AskCall = {
  readonly args: { readonly processId: string; readonly userMessage: string };
};

export const warmTranscriptOf = ({ answer }: Params) => {
  const starts = new Map<string, WarmStartArgs>();
  const transcripts = new Map<string, string>();
  return {
    voice_warm_start: async ({ args }: StartCall) => {
      const processId = `live-warm-${starts.size + 1}`;
      starts.set(processId, args);
      return { processId };
    },
    voice_warm_ask: async ({ args }: AskCall) => {
      const start = starts.get(args.processId);
      const before = transcripts.get(args.processId);
      const userMessage =
        before === undefined ? args.userMessage : `${before}\n\n${args.userMessage}`;
      const asked = Date.now();
      try {
        const text = await answer({
          systemPrompt: start?.systemPrompt ?? '',
          userMessage,
          providerId: start?.providerId ?? 'none',
          ...(start?.model === undefined ? {} : { model: start.model }),
          ...(start?.effort == null ? {} : { effort: start.effort }),
        });
        const totalMs = Date.now() - asked;
        transcripts.set(args.processId, `${userMessage}\n\nYour answer: ${text}`);
        return { outcome: 'answered', text, isError: false, firstByteMs: totalMs, totalMs };
      } catch (error) {
        const totalMs = Date.now() - asked;
        return {
          outcome: 'answered',
          text: String(error),
          isError: true,
          firstByteMs: totalMs,
          totalMs,
        };
      }
    },
    voice_warm_close: null,
    voice_warm_cancel: null,
  };
};
