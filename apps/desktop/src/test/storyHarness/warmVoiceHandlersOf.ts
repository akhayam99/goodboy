import type { InvokeHandlers } from '../invokeMock';

type SummarizeResult = {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number | null;
};

type InvokeParams = {
  readonly command: string;
  readonly args: unknown;
};

type ValueParams = {
  readonly value: unknown;
};

type Params = {
  readonly invoke: (params: InvokeParams) => Promise<unknown>;
  readonly isStateful?: boolean;
};

type StartCall = {
  readonly args: { readonly systemPrompt: string };
};

type AskCall = {
  readonly args: { readonly processId: string; readonly userMessage: string };
};

const summarizeResultOf = ({ value }: ValueParams): SummarizeResult | null => {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('stdout' in value) ||
    typeof value.stdout !== 'string' ||
    !('stderr' in value) ||
    typeof value.stderr !== 'string'
  ) {
    return null;
  }
  const exitCode =
    'exitCode' in value && typeof value.exitCode === 'number' ? value.exitCode : null;
  return { stdout: value.stdout, stderr: value.stderr, exitCode };
};

const resultTextOf = ({ stdout }: Pick<SummarizeResult, 'stdout'>): string => {
  try {
    const parsed: unknown = JSON.parse(stdout);
    if (typeof parsed === 'object' && parsed !== null && 'result' in parsed) {
      return String(parsed.result);
    }
  } catch {
    return stdout;
  }
  return stdout;
};

export const warmVoiceHandlersOf = ({ invoke, isStateful = false }: Params): InvokeHandlers => {
  const systemPrompts = new Map<string, string>();
  const transcripts = new Map<string, string>();
  let count = 0;
  return {
    voice_warm_start: ({ args }: StartCall) => {
      count += 1;
      const processId = `voice-warm-story-${count}`;
      systemPrompts.set(processId, args.systemPrompt);
      return { processId };
    },
    voice_warm_ask: async ({ args }: AskCall) => {
      const userMessageOf = ({ args: call }: AskCall): string => {
        const before = transcripts.get(call.processId);
        return isStateful && before !== undefined
          ? `${before}\n\n${call.userMessage}`
          : call.userMessage;
      };
      const raw = await invoke({
        command: 'summarize_session',
        args: {
          args: {
            providerId: 'anthropic',
            systemPrompt: systemPrompts.get(args.processId) ?? '',
            userMessage: userMessageOf({ args }),
          },
        },
      });
      const result = summarizeResultOf({ value: raw });
      if (result === null) {
        return { outcome: 'closed', text: '', isError: false, firstByteMs: 0, totalMs: 0 };
      }
      const isError = (result.exitCode ?? 0) !== 0;
      transcripts.set(
        args.processId,
        `${userMessageOf({ args })}\n\nYour answer: ${resultTextOf({ stdout: result.stdout })}`,
      );
      return {
        outcome: 'answered',
        text: isError ? result.stderr : resultTextOf({ stdout: result.stdout }),
        isError,
        firstByteMs: 1,
        totalMs: 2,
      };
    },
    voice_warm_close: null,
    voice_warm_cancel: null,
  };
};
