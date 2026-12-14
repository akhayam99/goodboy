import { roleCapabilityLinesOf } from './roleCapabilities';
import {
  AUTO_DELEGATION_ROLES,
  AUTO_ROLE_WHEN,
  isAutoRoleStartable,
  type AutoDelegationRole,
} from './roles';

type RoleRowParams = {
  readonly role: AutoDelegationRole;
};

const roleRowOf = ({ role }: RoleRowParams): string => `- ${role}: ${AUTO_ROLE_WHEN[role]}.`;

export const autoCapabilityTable = (): string => {
  const roles = AUTO_DELEGATION_ROLES.filter((role) => isAutoRoleStartable({ role }));
  return [
    'CAPABILITY TABLE. Pick the narrowest role; an implementer is the fallback and comes back to you once when a narrower role fits ("roleReason" keeps it). A reviewer always joins a force push.',
    ...roles.map((role) => roleRowOf({ role })),
    ...roleCapabilityLinesOf(),
  ].join('\n');
};
