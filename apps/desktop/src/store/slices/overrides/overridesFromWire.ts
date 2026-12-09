import { parseModelWeights } from '@goodboy/db/parse-model-weights';
import { parseProviderPolicy, parseWorkflowRules } from '@goodboy/types';
import type { OverrideSettings } from '@goodboy/types';

export type WireOverrides = Omit<
  OverrideSettings,
  'providerPool' | 'workflowRules' | 'modelWeights'
> & {
  readonly providerPool?: unknown;
  readonly workflowRules?: unknown;
  readonly modelWeights?: unknown;
};

type Params = {
  readonly wire: WireOverrides;
};

export const overridesFromWire = ({ wire }: Params): OverrideSettings => ({
  ...wire,
  providerPool: parseProviderPolicy({
    value: wire.providerPool,
    defaultProviderId: wire.defaultProviderId,
  }),
  workflowRules: parseWorkflowRules({ value: wire.workflowRules }),
  modelWeights: parseModelWeights({ value: wire.modelWeights }),
});
