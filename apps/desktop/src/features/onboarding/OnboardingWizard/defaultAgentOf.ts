import type { ProviderId, ProviderPolicy } from '@goodboy/types';

type Params = {
  readonly held: ProviderId | null;
  readonly saved: ProviderId | null;
  readonly policy: ProviderPolicy | null;
  readonly ready: ReadonlyArray<ProviderId>;
};

export const defaultAgentOf = ({ held, saved, policy, ready }: Params): ProviderId | null => {
  if (held !== null && ready.includes(held)) {
    return held;
  }
  if (saved !== null && ready.includes(saved)) {
    return saved;
  }
  const ordered = policy?.find((entry) => entry.state === 'on' && ready.includes(entry.id));
  if (ordered !== undefined) {
    return ordered.id;
  }
  return ready.length === 1 ? (ready[0] ?? null) : null;
};
