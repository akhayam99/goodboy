type AuxArgs = {
  readonly providerId: string;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

type AuxCall = {
  readonly args: AuxArgs;
};

type Reply = {
  readonly text: string | ((userMessage: string) => string);
  readonly gate?: Promise<void>;
};

export type ScriptedVoiceModel = {
  readonly prompts: Array<AuxArgs>;
  readonly say: (reply: Reply) => void;
  readonly summarize: (call: AuxCall) => Promise<{
    readonly stdout: string;
    readonly stderr: string;
    readonly exitCode: number;
  }>;
};

const SILENT = '{"calls":[{"tool":"say","args":{"text":"Done."}}]}';

export const scriptedVoiceModel = (): ScriptedVoiceModel => {
  const replies: Array<Reply> = [];
  const prompts: Array<AuxArgs> = [];
  return {
    prompts,
    say: ({ text, gate }) => {
      replies.push(gate === undefined ? { text } : { text, gate });
    },
    summarize: async ({ args }) => {
      prompts.push(args);
      const reply = replies.shift() ?? { text: SILENT };
      if (reply.gate !== undefined) {
        await reply.gate;
      }
      const text = typeof reply.text === 'string' ? reply.text : reply.text(args.userMessage);
      return {
        stdout:
          args.providerId === 'anthropic'
            ? JSON.stringify({ result: text, subtype: 'success' })
            : text,
        stderr: '',
        exitCode: 0,
      };
    },
  };
};
