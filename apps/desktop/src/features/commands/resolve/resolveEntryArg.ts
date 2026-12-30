import type { CommandRisk } from '../commandRisk';
import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import { decideMatches } from './decideMatches';
import type { IndexEntry } from './indexEntry';
import { nearEntriesOf } from './nearEntriesOf';
import { nearResultOf } from './nearResultOf';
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

const POINTER_WORDS: ReadonlySet<string> = new Set([
  'quella',
  'quello',
  'quelle',
  'quelli',
  'sulla',
  'sulle',
  'sullo',
  'sui',
  'nello',
  'nei',
  'nelle',
  'allo',
  'alle',
  'dai',
  'dalle',
  'that',
  'about',
  'from',
  'l',
]);

const queryOf = ({ spoken, isNumeric }: QueryParams): SpokenQuery => {
  const said = spokenQueryOf({ text: spoken });
  const words = said.words.filter((word) => !POINTER_WORDS.has(word));
  const query = words.length === 0 ? said : { words, joined: words.join('') };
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
  const query = queryOf({ spoken, isNumeric });
  const ranked = rankEntries({ query, entries });
  const decision = decideMatches({ ranked, risk });
  if (decision.kind === 'one') {
    return { kind: 'value', value: decision.ranked.entry.value };
  }
  if (decision.kind === 'none') {
    return nearResultOf({
      argName,
      reason: `No ${noun} matches "${spoken.trim()}".`,
      near: nearEntriesOf({ query, entries }),
    });
  }
  return {
    kind: 'clarify',
    argName,
    question: `Which ${noun}?`,
    candidates: decision.options.map(({ entry }) => candidateOf({ entry })),
    ...(decision.more > 0 ? { more: decision.more } : {}),
  };
};
