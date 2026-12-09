import type { ProductSource } from './productSources';

type Params = {
  readonly sources: ReadonlyArray<ProductSource>;
  readonly pattern: RegExp;
};

export const countsOf = ({ sources, pattern }: Params): Record<string, number> =>
  Object.fromEntries(
    sources
      .map(({ path, text }) => [path, text.match(pattern)?.length ?? 0] as const)
      .filter(([, count]) => count > 0)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
