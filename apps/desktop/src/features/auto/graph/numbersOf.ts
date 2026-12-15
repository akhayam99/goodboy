type Entry = Readonly<{
  key: string;
  parentKey: string | null;
  createdAt: number;
  order: number;
}>;

type Params = {
  readonly entries: ReadonlyArray<Entry>;
};

type EntryParams = {
  readonly entry: Entry;
};

type KeyParams = {
  readonly key: string;
};

export type GraphNumber = Readonly<{
  number: string;
  depth: number;
  parentKey: string | null;
}>;

export const numbersOf = ({ entries }: Params): ReadonlyMap<string, GraphNumber> => {
  const known = new Set(entries.map((entry) => entry.key));
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const parentOf = ({ entry }: EntryParams): string | null => {
    if (entry.parentKey === null || !known.has(entry.parentKey)) {
      return null;
    }
    const seen = new Set<string>([entry.key]);
    let cursor: string | null = entry.parentKey;
    while (cursor !== null) {
      if (seen.has(cursor)) {
        return null;
      }
      seen.add(cursor);
      cursor = byKey.get(cursor)?.parentKey ?? null;
    }
    return entry.parentKey;
  };
  const sorted = [...entries].sort((first, second) =>
    first.createdAt === second.createdAt
      ? first.order - second.order
      : first.createdAt - second.createdAt,
  );
  const siblings = new Map<string | null, Array<string>>();
  const parents = new Map<string, string | null>();
  for (const entry of sorted) {
    const parent = parentOf({ entry });
    parents.set(entry.key, parent);
    const list = siblings.get(parent) ?? [];
    list.push(entry.key);
    siblings.set(parent, list);
  }
  const ordinalOf = new Map<string, number>();
  for (const list of siblings.values()) {
    list.forEach((key, index) => ordinalOf.set(key, index + 1));
  }
  const result = new Map<string, GraphNumber>();
  const resolve = ({ key }: KeyParams): GraphNumber => {
    const done = result.get(key);
    if (done !== undefined) {
      return done;
    }
    const parent = parents.get(key) ?? null;
    const ordinal = ordinalOf.get(key) ?? 1;
    const above = parent === null ? null : resolve({ key: parent });
    const made: GraphNumber = {
      number: above === null ? String(ordinal) : `${above.number}.${ordinal}`,
      depth: above === null ? 0 : above.depth + 1,
      parentKey: parent,
    };
    result.set(key, made);
    return made;
  };
  for (const entry of sorted) {
    resolve({ key: entry.key });
  }
  return result;
};
