import type { HeldAnswer } from './heldAnswer';

type Params = {
  readonly entry: Pick<HeldAnswer, 'questionId' | 'heldAtMs'>;
};

export const undoIdOf = ({ entry }: Params): string =>
  `answer:${entry.questionId}:${entry.heldAtMs}`;
