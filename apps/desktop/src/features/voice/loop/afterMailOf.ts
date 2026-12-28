import type { VoiceTurnAnswer } from '@goodboy/core/voice';

type Params = { readonly answer: VoiceTurnAnswer };

type TextParams = { readonly text: string };

const withoutMarksOf = ({ text }: TextParams): string =>
  text.replaceAll('[', '(').replaceAll(']', ')').replaceAll('<', '').replaceAll('>', '');

export const afterMailOf = ({ answer }: Params): VoiceTurnAnswer => {
  if (answer.kind === 'say') {
    return { ...answer, text: withoutMarksOf({ text: answer.text }) };
  }
  if (answer.kind !== 'ask') {
    return answer;
  }
  const text = [answer.question, answer.options.join(', ')].filter((part) => part !== '').join(' ');
  return { kind: 'say', text: withoutMarksOf({ text }), targets: [] };
};
