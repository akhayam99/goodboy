import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import type { IndexEntry } from './indexEntry';

type Params = {
  readonly argName: string;
  readonly noun: string;
  readonly entries: ReadonlyArray<IndexEntry>;
};

const MAX_OPTIONS = 3;

export const contextResultOf = ({ argName, noun, entries }: Params): ArgResult => {
  const live = entries.filter((entry) => entry.isLive !== false);
  const pool = live.length > 0 ? live : entries;
  const only = pool.length === 1 ? pool[0] : undefined;
  if (only !== undefined) {
    return { kind: 'value', value: only.value };
  }
  if (pool.length === 0) {
    return { kind: 'notFound', reason: `There is no ${noun} here.` };
  }
  return {
    kind: 'clarify',
    argName,
    question: `Which ${noun}?`,
    candidates: [...pool]
      .sort((a, b) => b.activityAt - a.activityAt)
      .slice(0, MAX_OPTIONS)
      .map((entry) => candidateOf({ entry })),
    ...(pool.length > MAX_OPTIONS ? { more: pool.length - MAX_OPTIONS } : {}),
  };
};
