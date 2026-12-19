import { buildVoiceTurn } from './buildVoiceTurn';
import { parseVoiceTurn } from './parseVoiceTurn';
import type { VoiceTurnAnswer, VoiceTurnInput } from './voiceTurnTypes';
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

export const askVoiceTurn = async ({
  input,
  complete,
  doOffset,
}: Params): Promise<VoiceTurnAnswer> => {
  const prompt = buildVoiceTurn(input);
  const first = parseVoiceTurn({
    text: await complete({ prompt }),
    tools: input.tools,
    doOffset,
  });
  if (first.kind !== 'invalid') {
    return first;
  }
  const second = parseVoiceTurn({
    text: await complete({ prompt: retryPromptOf({ prompt, error: first.error }) }),
    tools: input.tools,
    doOffset,
  });
  return second.kind === 'invalid' ? { kind: 'notUnderstood' } : second;
};
