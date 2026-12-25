import type { PendingConfirm, PendingStep } from '../../commands/plan';
import type { ResolvedArgs } from '../../commands/resolvedArgs';
import { wordsOf } from '../../commands/resolve/wordsOf';
import { APP_SENTENCES, type AppSentences } from './appSentences';

type Params = {
  readonly pending: PendingStep;
  readonly args: ResolvedArgs | null;
  readonly language: string | null;
};

type NumbersParams = {
  readonly pending: PendingConfirm;
  readonly args: ResolvedArgs | null;
};

type MergeParams = {
  readonly sentences: AppSentences;
  readonly numbers: ReadonlyArray<number>;
};

const SENTENCES: ReadonlyMap<string, AppSentences> = new Map(Object.entries(APP_SENTENCES));

const pullRequestNumbersOf = ({ pending, args }: NumbersParams): ReadonlyArray<number> | null => {
  const all = [args, ...(pending.covers ?? []).map((covered) => covered.args)];
  const numbers = all.flatMap((given) => {
    const pr = given?.['pullRequest'];
    return typeof pr === 'object' ? [pr.number] : [];
  });
  return numbers.length === all.length ? numbers : null;
};

const mergeSentenceOf = ({ sentences, numbers }: MergeParams): string => {
  const items = numbers.map((number) => sentences.numberOf.replace('{number}', String(number)));
  const last = items.pop() ?? '';
  const named = items.length === 0 ? last : `${items.join(', ')} ${sentences.and} ${last}`;
  return sentences.mergeOf.replace('{items}', named);
};

export const appSentenceOf = ({ pending, args, language }: Params): string | null => {
  const sentences = language === null ? undefined : SENTENCES.get(language);
  if (sentences === undefined) {
    return null;
  }
  if (pending.kind === 'clarify') {
    return sentences.question;
  }
  const [verb = '', ...others] = wordsOf({ text: pending.verb });
  if (verb === 'merge' && others.length > 0) {
    return sentences.confirm;
  }
  const numbers = verb === 'merge' ? pullRequestNumbersOf({ pending, args }) : null;
  if (numbers !== null) {
    return mergeSentenceOf({ sentences, numbers });
  }
  const covered = pending.covers?.length ?? 0;
  if (covered > 0) {
    return covered === 1 ? sentences.both : sentences.all;
  }
  return Object.hasOwn(sentences.verbs, verb)
    ? (sentences.verbs[verb] ?? sentences.confirm)
    : sentences.confirm;
};
