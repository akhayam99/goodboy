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
  const parents = new Map<string, string | null>();
  for (const entry of sorted) {
    const parent = parentOf({ entry });
    parents.set(entry.key, parent);
  }
  const treeRootOf = new Map<string, string>();
  const resolveRoot = ({ key }: KeyParams): string => {
    const done = treeRootOf.get(key);
    if (done !== undefined) {
      return done;
    }
    const parent = parents.get(key) ?? null;
    const root = parent === null ? key : resolveRoot({ key: parent });
    treeRootOf.set(key, root);
    return root;
  };
  const ordinalOf = new Map<string, number>();
  const nextByRoot = new Map<string | null, number>();
  for (const entry of sorted) {
    const root = resolveRoot({ key: entry.key });
    const group = root === entry.key ? null : root;
    const ordinal = (nextByRoot.get(group) ?? 0) + 1;
    nextByRoot.set(group, ordinal);
    ordinalOf.set(entry.key, ordinal);
  }
  const result = new Map<string, GraphNumber>();
  for (const entry of sorted) {
    const root = resolveRoot({ key: entry.key });
    const ordinal = ordinalOf.get(entry.key) ?? 1;
    const rootNumber = String(ordinalOf.get(root) ?? 1);
    result.set(entry.key, {
      number: root === entry.key ? rootNumber : `${rootNumber}.${ordinal}`,
      depth: root === entry.key ? 0 : 1,
      parentKey: parents.get(entry.key) ?? null,
    });
  }
  return result;
};
