import type { ProviderId, ProviderLimits } from '@goodboy/types';

export type CleanRun = Readonly<{
  provider: string;
  cleanTurns: number;
  lastEndedAtMs: number;
}>;

type Params = {
  readonly limits: Readonly<Partial<Record<ProviderId, ProviderLimits>>>;
  readonly runs: ReadonlyArray<CleanRun>;
  readonly strikes: Readonly<Partial<Record<ProviderId, number>>>;
};

export const providersProvenOpen = ({ limits, runs, strikes }: Params): ReadonlyArray<ProviderId> =>
  Object.values(limits)
    .filter((entry): entry is ProviderLimits => entry !== undefined)
    .filter((entry) => {
      const observedMs = Date.parse(entry.observedAt);
      const struckMs = strikes[entry.providerId] ?? Number.NEGATIVE_INFINITY;
      return runs.some(
        (run) =>
          run.provider === entry.providerId &&
          run.cleanTurns > 0 &&
          run.lastEndedAtMs > observedMs &&
          run.lastEndedAtMs > struckMs,
      );
    })
    .map((entry) => entry.providerId);
