import { parseAutoDelegationRole } from '@goodboy/core/auto';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import { isEffortLevel, type StepSize } from '@goodboy/types';
import { estimateKeyOf } from '../../workTreeModel/agentWorkTime';
import type { DelegationCardModel } from './delegationCardOf';
import { textField } from './readJson';

type Params = {
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
};

const SIZES: ReadonlyMap<string, StepSize> = new Map([
  ['light', 'small'],
  ['standard', 'medium'],
  ['heavy', 'large'],
]);

export const agentEstimateKeyOf = ({ delegation, card }: Params): EstimateKey | null => {
  const role = parseAutoDelegationRole({ role: delegation.role });
  if (role === null) {
    return null;
  }
  return estimateKeyOf({
    role,
    provider: card.provider,
    model: card.model,
    effort: card.effort !== null && isEffortLevel(card.effort) ? card.effort : null,
    size: SIZES.get(textField({ source: delegation.request, key: 'difficulty' }) ?? '') ?? null,
  });
};
