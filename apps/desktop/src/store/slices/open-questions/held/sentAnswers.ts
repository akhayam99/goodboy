import type { HeldAnswer } from './heldAnswer';

type Params = {
  readonly entry: Pick<HeldAnswer, 'questionId' | 'heldAtMs'>;
};

const KEPT = 20;

let sent: ReadonlyArray<string> = [];

const sentKeyOf = ({ entry }: Params): string => `${entry.questionId}:${entry.heldAtMs}`;

export const sentAnswers = {
  add: ({ entry }: Params): void => {
    sent = [...sent, sentKeyOf({ entry })].slice(-KEPT);
  },
  has: ({ entry }: Params): boolean => sent.includes(sentKeyOf({ entry })),
};
