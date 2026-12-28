import type { VoiceTurnAnswer } from '@goodboy/core/voice';

type Params = { readonly answer: VoiceTurnAnswer };

export const afterMailOf = ({ answer }: Params): VoiceTurnAnswer =>
  answer.kind === 'say'
    ? {
        ...answer,
        text: answer.text
          .replaceAll('[', '(')
          .replaceAll(']', ')')
          .replaceAll('<', '')
          .replaceAll('>', ''),
      }
    : answer;
