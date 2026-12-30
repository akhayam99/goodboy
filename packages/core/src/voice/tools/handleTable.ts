export type HandleEntry<V> = {
  readonly kind: string;
  readonly value: V;
};

type NameParams<V> = {
  readonly kind: string;
  readonly value: V;
};

type FindParams = {
  readonly handle: string;
};

export type HandleTable<V> = {
  readonly handleOf: (params: NameParams<V>) => string;
  readonly entryOf: (params: FindParams) => HandleEntry<V> | null;
};

const PREFIX: Readonly<Record<string, string>> = {
  session: 's',
  pullRequest: 'pr',
  task: 't',
  record: 't',
  agent: 'a',
  project: 'p',
  event: 'e',
  terminalTab: 'tab',
  guide: 'g',
  mail: 'm',
  meeting: 'mt',
  thread: 'th',
};

const FALLBACK_PREFIX = 'x';

type SameParams<V> = {
  readonly a: V;
  readonly b: V;
};

type Params<V> = {
  readonly isSame: (params: SameParams<V>) => boolean;
};

export const createHandleTable = <V>({ isSame }: Params<V>): HandleTable<V> => {
  const entries = new Map<string, HandleEntry<V>>();
  const counts = new Map<string, number>();
  return {
    handleOf: ({ kind, value }) => {
      for (const [handle, entry] of entries) {
        if (entry.kind === kind && isSame({ a: entry.value, b: value })) {
          return handle;
        }
      }
      const prefix = PREFIX[kind] ?? FALLBACK_PREFIX;
      const next = (counts.get(prefix) ?? 0) + 1;
      counts.set(prefix, next);
      const handle = `${prefix}${next}`;
      entries.set(handle, { kind, value });
      return handle;
    },
    entryOf: ({ handle }) => entries.get(handle) ?? null,
  };
};
