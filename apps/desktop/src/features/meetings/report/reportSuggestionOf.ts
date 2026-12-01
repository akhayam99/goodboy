import { getDefaultTurnModel } from '@goodboy/core/providers';
import type { EffortLevel, ProviderId } from '@goodboy/types';
import type { ModelState } from '../../../store/runtime/models/selectModelContext';
import { selectResolution } from '../../../store/runtime/models/selectResolution';
import { REPORT_PROVIDERS } from './REPORT_PROVIDERS';

export type ReportRoute = Readonly<{
  provider: ProviderId;
  model: string;
  effort: EffortLevel;
}>;

const FALLBACK_EFFORT: EffortLevel = 'medium';

const FALLBACK_PROVIDER: ProviderId = 'anthropic';

type Params = {
  readonly state: ModelState;
};

export const reportSuggestionOf = ({ state }: Params): ReportRoute => {
  const resolution = selectResolution({
    state,
    slot: { kind: 'role', id: 'report' },
    providers: REPORT_PROVIDERS,
  });
  if (!REPORT_PROVIDERS.includes(resolution.provider)) {
    return {
      provider: FALLBACK_PROVIDER,
      model: getDefaultTurnModel({ id: FALLBACK_PROVIDER }),
      effort: FALLBACK_EFFORT,
    };
  }
  return {
    provider: resolution.provider,
    model: resolution.model,
    effort: resolution.effort ?? FALLBACK_EFFORT,
  };
};
