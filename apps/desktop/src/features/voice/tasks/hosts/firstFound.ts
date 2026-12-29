import type { HostRead } from '../types';

type WordingParams<Wording> = {
  readonly wording: Wording;
};

type Params<Wording> = {
  readonly wordings: ReadonlyArray<Wording>;
  readonly read: (params: WordingParams<Wording>) => Promise<HostRead>;
};

const NOTHING: HostRead = { records: [], isPartial: false, unread: null };

export const firstFound = async <Wording>({
  wordings,
  read,
}: Params<Wording>): Promise<HostRead> => {
  let last = NOTHING;
  for (const wording of wordings) {
    const page = await read({ wording });
    last = {
      records: page.records,
      isPartial: page.isPartial || last.isPartial,
      unread: page.unread ?? last.unread,
    };
    if (page.records.length > 0) {
      return last;
    }
  }
  return last;
};
