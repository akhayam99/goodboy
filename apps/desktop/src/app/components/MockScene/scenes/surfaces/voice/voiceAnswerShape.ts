import type { Answer } from '../../../../../../features/commands/answer';

export type VoiceAnswerShape = {
  readonly said: string;
  readonly commandId: string;
  readonly describe: string;
  readonly answer: Answer;
};
