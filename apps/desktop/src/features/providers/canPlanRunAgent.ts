import type { ProviderId } from '@goodboy/types';

const PLANS_WITHOUT_AGENT: Readonly<Partial<Record<ProviderId, ReadonlySet<string>>>> = {
  anthropic: new Set(['free']),
};

type Params = {
  readonly providerId: ProviderId;
  readonly plan: string | null;
};

export const canPlanRunAgent = ({ providerId, plan }: Params): boolean =>
  plan === null || PLANS_WITHOUT_AGENT[providerId]?.has(plan.toLowerCase()) !== true;
