import type { TurnProviderOverride } from '@goodboy/types';
import type { OverrideScope } from './overrideOffNoticeMessage';

type Params = {
  readonly effective: TurnProviderOverride | undefined;
  readonly agent: TurnProviderOverride | undefined;
};

export const overrideScopeOf = ({ effective, agent }: Params): OverrideScope => {
  if (effective !== undefined && effective === agent) {
    return 'agent';
  }
  return 'turn';
};
