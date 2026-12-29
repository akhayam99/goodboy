import { trackerFailureOf } from '../trackerFailureOf';
import type { HostRead } from '../types';

type WordingParams<Wording> = {
  readonly wording: Wording;
};

type LaterParams<Wording> = Params<Wording> & {
  readonly last: HostRead;
};

type Params<Wording> = {
  readonly wordings: ReadonlyArray<Wording>;
  readonly read: (params: WordingParams<Wording>) => Promise<HostRead>;
};

const NOTHING: HostRead = { records: [], isPartial: false, unread: null };

const laterFound = async <Wording>({
  wordings,
  read,
  last,
}: LaterParams<Wording>): Promise<HostRead> => {
  let kept = last;
  for (const wording of wordings) {
    if (kept.records.length > 0) {
      return kept;
    }
    try {
      const page = await read({ wording });
      kept = {
        records: page.records,
        isPartial: page.isPartial || kept.isPartial,
        unread: page.unread ?? kept.unread,
      };
    } catch (error) {
      return { ...kept, unread: trackerFailureOf({ error }) };
    }
  }
  return kept;
};

export const firstFound = async <Wording>({
  wordings: [first, ...later],
  read,
}: Params<Wording>): Promise<HostRead> =>
  first === undefined
    ? NOTHING
    : laterFound({ wordings: later, read, last: await read({ wording: first }) });
