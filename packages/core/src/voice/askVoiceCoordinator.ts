import { buildVoicePrompt } from './buildVoicePrompt';
import { parseVoiceAnswer } from './parseVoiceAnswer';
import type { VoiceAnswer, VoiceComplete, VoicePrompt, VoicePromptInput } from './voiceTypes';

type Params = {
  readonly input: VoicePromptInput;
  readonly complete: VoiceComplete;
};

type RetryParams = {
  readonly prompt: VoicePrompt;
  readonly error: string;
};

const retryPromptOf = ({ prompt, error }: RetryParams): VoicePrompt => ({
  systemPrompt: prompt.systemPrompt,
  userMessage: [
    prompt.userMessage,
    '',
    `Your last answer was rejected: ${error}`,
    'Answer again with the JSON object only.',
  ].join('\n'),
});

export const askVoiceCoordinator = async ({ input, complete }: Params): Promise<VoiceAnswer> => {
  const prompt = buildVoicePrompt(input);
  const first = parseVoiceAnswer({ text: await complete({ prompt }), catalog: input.catalog });
  if (first.kind !== 'invalid') {
    return first;
  }
  const retry = retryPromptOf({ prompt, error: first.error });
  const second = parseVoiceAnswer({
    text: await complete({ prompt: retry }),
    catalog: input.catalog,
  });
  return second.kind === 'invalid' ? { kind: 'notUnderstood' } : second;
};
