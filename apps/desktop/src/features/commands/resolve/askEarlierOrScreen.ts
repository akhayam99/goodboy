import type { ResolvedValue } from '../resolvedArgs';
import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import type { IndexEntry } from './indexEntry';
import { valueKeyOf } from './valueKeyOf';

type Params = {
  readonly argName: string;
  readonly noun: string;
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly earlier: ResolvedValue;
  readonly screenValue: ResolvedValue;
};

type FindParams = {
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly value: ResolvedValue;
};

const matchingEntryOf = ({ entries, value }: FindParams): IndexEntry | undefined => {
  const key = valueKeyOf({ value });
  return entries.find((entry) => valueKeyOf({ value: entry.value }) === key);
};

export const askEarlierOrScreen = ({
  argName,
  noun,
  entries,
  earlier,
  screenValue,
}: Params): ArgResult | null => {
  if (valueKeyOf({ value: earlier }) === valueKeyOf({ value: screenValue })) {
    return null;
  }
  const talked = matchingEntryOf({ entries, value: earlier });
  const shown = matchingEntryOf({ entries, value: screenValue });
  if (talked === undefined || shown === undefined) {
    return null;
  }
  return {
    kind: 'clarify',
    argName,
    question: `Which ${noun}? The screen shows another one.`,
    candidates: [
      { ...candidateOf({ entry: talked }), detail: 'Talked about' },
      { ...candidateOf({ entry: shown }), detail: 'On screen' },
    ],
  };
};
