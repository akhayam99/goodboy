import type { CommandRisk } from '../commandRisk';
import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import { decideMatches } from './decideMatches';
import type { IndexEntry } from './indexEntry';
import { numberOfWords } from './numberOfWords';
import { rankEntries } from './rankEntries';
import { spokenQueryOf, type SpokenQuery } from './spokenQueryOf';

type Params = {
  readonly argName: string;
  readonly spoken: string;
  readonly noun: string;
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly risk: CommandRisk;
  readonly isNumeric: boolean;
};

type QueryParams = {
  readonly spoken: string;
  readonly isNumeric: boolean;
};

const queryOf = ({ spoken, isNumeric }: QueryParams): SpokenQuery => {
  const query = spokenQueryOf({ text: spoken });
  const number = isNumeric ? numberOfWords({ text: query.words.join(' ') }) : null;
  return number === null ? query : { words: [String(number)], joined: String(number) };
};

export const resolveEntryArg = ({
  argName,
  spoken,
  noun,
  entries,
  risk,
  isNumeric,
}: Params): ArgResult => {
  const ranked = rankEntries({ query: queryOf({ spoken, isNumeric }), entries });
  const decision = decideMatches({ ranked, risk });
  if (decision.kind === 'one') {
    return { kind: 'value', value: decision.ranked.entry.value };
  }
  if (decision.kind === 'none') {
    return { kind: 'notFound', reason: `No ${noun} matches "${spoken.trim()}".` };
  }
  return {
    kind: 'clarify',
    argName,
    question: `Which ${noun}?`,
    candidates: decision.options.map(({ entry }) => candidateOf({ entry })),
    ...(decision.more > 0 ? { more: decision.more } : {}),
  };
};
