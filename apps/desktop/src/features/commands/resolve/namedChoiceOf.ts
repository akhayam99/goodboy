import type { IndexEntry } from './indexEntry';
import { wordsOf } from './wordsOf';

type Params = {
  readonly spoken: string;
  readonly entries: ReadonlyArray<IndexEntry>;
};

const PLURAL_LEADS: ReadonlySet<string> = new Set([
  'i',
  'gli',
  'le',
  'miei',
  'mie',
  'tutti',
  'tutte',
  'my',
  'all',
]);

export const namedChoiceOf = ({ spoken, entries }: Params): IndexEntry | null => {
  const said = wordsOf({ text: spoken })
    .filter((word) => !PLURAL_LEADS.has(word))
    .join(' ');
  const named = entries.filter((entry) =>
    [entry.label, ...entry.secondary].some((name) => wordsOf({ text: name }).join(' ') === said),
  );
  return named.length === 1 ? (named[0] ?? null) : null;
};
