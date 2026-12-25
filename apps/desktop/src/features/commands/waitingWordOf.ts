import type { Plan } from './plan';
import { wordsOf } from './resolve/wordsOf';

type Params = {
  readonly text: string;
  readonly plan: Plan | null;
};

const YES_HEARD: ReadonlySet<string> = new Set([
  'c',
  'see',
  'si',
  'yes',
  'ja',
  'oui',
  'vale',
  'ok',
]);
const CANCEL_HEARD: ReadonlySet<string> = new Set([
  'annul',
  'annula',
  'anula',
  'annulla',
  'cancel',
  'stop',
  'no',
]);

export const waitingWordOf = ({ text, plan }: Params): string => {
  const pendings = (plan?.steps ?? []).flatMap((step) =>
    step.pending === null ? [] : [step.pending],
  );
  if (pendings.length === 0) {
    return text;
  }
  const words = wordsOf({ text });
  const word = words.length === 1 ? words[0] : undefined;
  if (word === undefined) {
    return text;
  }
  if (YES_HEARD.has(word) && pendings.some((pending) => pending.kind === 'confirm')) {
    return 'yes';
  }
  return CANCEL_HEARD.has(word) ? 'cancel' : text;
};
