import type { LookSource } from './threadLookTypes';

type Params = {
  readonly sources: ReadonlyArray<LookSource>;
  readonly added: ReadonlyArray<LookSource>;
};

type OneParams = {
  readonly sources: ReadonlyArray<LookSource>;
  readonly source: LookSource;
};

type ReadParams = {
  readonly known: LookSource;
  readonly source: LookSource;
};

const readAgainOf = ({ known, source }: ReadParams): LookSource => {
  if (known.read === 'none') {
    return { ...source, label: known.label };
  }
  return known.read === source.read ? known : { ...known, read: 'part' };
};

const withOne = ({ sources, source }: OneParams): ReadonlyArray<LookSource> => {
  if (sources.some(({ key }) => key === source.key)) {
    return sources.map((known) =>
      known.key === source.key ? readAgainOf({ known, source }) : known,
    );
  }
  const kept = sources.filter(
    ({ key, read }) => source.read === 'none' || read !== 'whole' || !source.replaces.includes(key),
  );
  const labels = new Set(kept.map(({ label }) => label));
  let label = source.label;
  for (let count = 2; labels.has(label); count += 1) {
    label = `${source.label} (${count})`;
  }
  return [...kept, { ...source, label }];
};

export const withLookSources = ({ sources, added }: Params): ReadonlyArray<LookSource> =>
  added.reduce((all, source) => withOne({ sources: all, source }), sources);
