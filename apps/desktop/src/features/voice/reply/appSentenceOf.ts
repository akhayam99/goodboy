import type { PendingStep } from '../../commands/plan';
import { wordsOf } from '../../commands/resolve/wordsOf';
import { APP_SENTENCES, type AppSentences } from './appSentences';

type Params = {
  readonly pending: PendingStep;
  readonly language: string | null;
};

const SENTENCES: ReadonlyMap<string, AppSentences> = new Map(Object.entries(APP_SENTENCES));

export const appSentenceOf = ({ pending, language }: Params): string | null => {
  const sentences = language === null ? undefined : SENTENCES.get(language);
  if (sentences === undefined) {
    return null;
  }
  if (pending.kind === 'clarify') {
    return sentences.question;
  }
  const verb = wordsOf({ text: pending.verb })[0] ?? '';
  return Object.hasOwn(sentences.verbs, verb)
    ? (sentences.verbs[verb] ?? sentences.confirm)
    : sentences.confirm;
};
