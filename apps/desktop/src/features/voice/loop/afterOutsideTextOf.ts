import type { VoiceTurnAnswer } from '@goodboy/core/voice';

type Params = { readonly answer: VoiceTurnAnswer };

export const afterOutsideTextOf = ({ answer }: Params): VoiceTurnAnswer => {
  if (answer.kind !== 'ask') {
    return answer;
  }
  const text = [answer.question, answer.options.join(', ')].filter((part) => part !== '').join(' ');
  return { kind: 'say', text, targets: [] };
};
