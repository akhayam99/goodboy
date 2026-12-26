import { PROVIDER_IDS } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { limitRowsOf } from '../../../home/widgets/ProviderLimits/limitRowsOf';
import { usageWindowFactsOf } from '../../../providers/limits/usageWindowFactsOf';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import type { LookBase } from './lookParams';

type Params = Pick<LookBase, 'state'> & {
  readonly now: number;
};

export const lookUsage = ({ state, now }: Params) => {
  const connected = state.providers
    .filter((provider) => provider.connection === 'connected')
    .map((provider) => provider.id);
  const rows = limitRowsOf({ order: PROVIDER_IDS, connected, limits: state.providerLimits });
  const known = new Set(rows.map((row) => row.providerId));
  return {
    windows: rows.map(({ providerId, window, siblings }) => {
      const facts = usageWindowFactsOf({ window, siblings, nowMs: now });
      return {
        provider: PROVIDER_LABEL[providerId],
        window: facts.label,
        used: facts.percentText ?? 'unknown',
        reset: facts.resetText,
      };
    }),
    withoutUsage: connected.filter((id) => !known.has(id)).map((id) => PROVIDER_LABEL[id]),
    concluded: countNoun({ count: known.size, one: 'provider' }),
  };
};
