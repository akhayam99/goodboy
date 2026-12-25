import type { CommandRisk } from '../commandRisk';
import type { RawArg } from '../rawArgs';
import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import { decideMatches } from './decideMatches';
import type { IndexEntry } from './indexEntry';
import { nearEntriesOf } from './nearEntriesOf';
import { nearResultOf } from './nearResultOf';
import { rankEntries, type Ranked } from './rankEntries';
import { spokenQueryOf } from './spokenQueryOf';
import { valueKeyOf } from './valueKeyOf';

type Params = {
  readonly argName: string;
  readonly spoken: string;
  readonly gloss: RawArg | undefined;
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly risk: CommandRisk;
};

type GlossParams = {
  readonly gloss: RawArg | undefined;
};

type RankParams = {
  readonly texts: ReadonlyArray<string>;
  readonly entries: ReadonlyArray<IndexEntry>;
};

export const GLOSS_ARG = 'gloss';

const glossTextOf = ({ gloss }: GlossParams): string | null => {
  if (typeof gloss === 'string') {
    return gloss;
  }
  return typeof gloss === 'object' && 'spoken' in gloss ? gloss.spoken : null;
};

const bestOf = ({ texts, entries }: RankParams): ReadonlyArray<Ranked> => {
  const best = new Map<string, Ranked>();
  for (const text of texts) {
    for (const ranked of rankEntries({ query: spokenQueryOf({ text }), entries })) {
      const key = valueKeyOf({ value: ranked.entry.value });
      const held = best.get(key);
      if (held === undefined || held.score < ranked.score) {
        best.set(key, ranked);
      }
    }
  }
  return [...best.values()].sort((a, b) =>
    a.score === b.score ? b.entry.activityAt - a.entry.activityAt : b.score - a.score,
  );
};

const namedExactlyOf = ({ texts, entries }: RankParams): IndexEntry | null => {
  const said = new Set(
    texts.map((text) => spokenQueryOf({ text }).joined).filter((joined) => joined !== ''),
  );
  const named = entries.filter((entry) => said.has(spokenQueryOf({ text: entry.label }).joined));
  return named.length === 1 ? (named[0] ?? null) : null;
};

export const resolveThingArg = ({ argName, spoken, gloss, entries, risk }: Params): ArgResult => {
  const glossText = glossTextOf({ gloss });
  const texts = [spoken, ...(glossText === null || glossText.trim() === '' ? [] : [glossText])];
  const named = risk === 'confirm' ? null : namedExactlyOf({ texts, entries });
  if (named !== null) {
    return { kind: 'value', value: named.value };
  }
  const decision = decideMatches({ ranked: bestOf({ texts, entries }), risk });
  if (decision.kind === 'one') {
    return { kind: 'value', value: decision.ranked.entry.value };
  }
  if (decision.kind === 'none') {
    return nearResultOf({
      argName,
      reason: `Nothing matches "${spoken.trim()}".`,
      near: nearEntriesOf({ query: spokenQueryOf({ text: spoken }), entries }),
    });
  }
  return {
    kind: 'clarify',
    argName,
    question: 'Which one?',
    candidates: decision.options.map(({ entry }) => candidateOf({ entry })),
    ...(decision.more > 0 ? { more: decision.more } : {}),
  };
};
