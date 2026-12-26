import { buildVoiceTurn } from './buildVoiceTurn';
import { parseVoiceTurn } from './parseVoiceTurn';
import type { VoiceTurnAnswer, VoiceTurnInput, VoiceTurnParsed } from './voiceTurnTypes';
import type { VoiceComplete, VoicePrompt } from './voiceTypes';

type Params = {
  readonly input: VoiceTurnInput;
  readonly complete: VoiceComplete;
  readonly doOffset: number;
};

type RetryParams = {
  readonly prompt: VoicePrompt;
  readonly error: string;
};

const MEANT_FOR_YOU =
  'the developer spoke or typed to you on purpose, so the sentence is for you. Answer it, small talk too, with a say call.';

const retryPromptOf = ({ prompt, error }: RetryParams): VoicePrompt => {
  const rejection = [
    '',
    `Your last answer was rejected: ${error}`,
    'Answer again with the JSON object only.',
  ];
  return {
    systemPrompt: prompt.systemPrompt,
    userMessage: [prompt.userMessage, ...rejection].join('\n'),
    ...(prompt.followUp !== undefined && {
      followUp: [prompt.followUp, ...rejection].join('\n'),
    }),
  };
};

type AskParams = {
  readonly prompt: VoicePrompt;
};

type RejectionParams = {
  readonly parsed: VoiceTurnParsed;
  readonly isOpenMic: boolean;
};

const rejectionOf = ({ parsed, isOpenMic }: RejectionParams): string | null => {
  if (parsed.kind === 'invalid') {
    return parsed.error;
  }
  return parsed.kind === 'notForMe' && !isOpenMic ? MEANT_FOR_YOU : null;
};

export const askVoiceTurn = async ({
  input,
  complete,
  doOffset,
}: Params): Promise<VoiceTurnAnswer> => {
  const prompt = buildVoiceTurn(input);
  const isOpenMic = input.isOpenMic === true;
  const ask = async ({ prompt: asked }: AskParams): Promise<VoiceTurnParsed> =>
    parseVoiceTurn({ text: await complete({ prompt: asked }), tools: input.tools, doOffset });
  let parsed = await ask({ prompt });
  let triesLeft = parsed.kind === 'notForMe' ? 2 : 1;
  let error = rejectionOf({ parsed, isOpenMic });
  while (error !== null && triesLeft > 0) {
    parsed = await ask({ prompt: retryPromptOf({ prompt, error }) });
    error = rejectionOf({ parsed, isOpenMic });
    triesLeft -= 1;
  }
  return parsed.kind === 'invalid' ? { kind: 'notUnderstood' } : parsed;
};
