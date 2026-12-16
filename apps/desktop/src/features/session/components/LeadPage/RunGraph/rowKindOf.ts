import { parseAutoDelegationRole } from '@goodboy/core/auto';
import { kindForRole, type AgentKind } from '../../../agent-kind';

type Params = {
  readonly role: string;
};

export const rowKindOf = ({ role }: Params): AgentKind => {
  const parsed = parseAutoDelegationRole({ role });
  return parsed === null ? 'generic' : kindForRole({ role: parsed });
};
