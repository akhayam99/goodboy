import type { VoiceTurnAnswer } from '@goodboy/core/voice';

type Params = {
  readonly answer: VoiceTurnAnswer;
  readonly isFirst: boolean;
};

export const lateQuestionOf = ({ answer, isFirst }: Params): VoiceTurnAnswer =>
  answer.kind === 'clarify' && !isFirst
    ? { kind: 'say', text: answer.question, targets: answer.targets ?? [] }
    : answer;
