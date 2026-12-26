import { parseAutoDelegationRole } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { AGENT_KIND_META, kindForRole } from '../../../../features/session/agent-kind';

export const GENERIC_RETRY_MESSAGE = 'Continue the agent that stopped from where it left off.';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'id' | 'role' | 'request'>;
};

export const autoRetryMessageOf = ({ delegation }: Params): string => {
  const parsed = parseAutoDelegationRole({ role: delegation.role });
  if (parsed === null) {
    return GENERIC_RETRY_MESSAGE;
  }
  const noun = AGENT_KIND_META[kindForRole({ role: parsed })].noun;
  const lead = `Continue the ${noun} that stopped (delegation ${delegation.id}) from where it left off`;
  const { task } = delegation.request;
  return typeof task === 'string' && task !== '' ? `${lead}: ${task}` : `${lead}.`;
};
