import { parseAutoDelegationRole } from '@goodboy/core/auto';
import { AGENT_KIND_META, kindForRole } from '../../session/agent-kind';

type Params = {
  readonly role: string;
};

export const nounOfRole = ({ role }: Params): string => {
  const parsed = parseAutoDelegationRole({ role });
  if (parsed !== null) {
    return AGENT_KIND_META[kindForRole({ role: parsed })].noun;
  }
  const entry = Object.entries(AGENT_KIND_META).find(([key]) => key === role);
  return entry === undefined ? AGENT_KIND_META.generic.noun : entry[1].noun;
};
