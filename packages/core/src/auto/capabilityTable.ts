import {
  AUTO_DELEGATION_ROLES,
  AUTO_ROLE_WHEN,
  isAutoRoleStartable,
  isAutoWriterRole,
  type AutoDelegationRole,
} from './roles';
import { AUTO_COMMAND_ROLES } from './roleTools';

type RoleRowParams = {
  readonly role: AutoDelegationRole;
};

const roleRowOf = ({ role }: RoleRowParams): string => `- ${role}: ${AUTO_ROLE_WHEN[role]}.`;

export const autoCapabilityTable = (): string => {
  const roles = AUTO_DELEGATION_ROLES.filter((role) => isAutoRoleStartable({ role }));
  const writers = roles.filter((role) => isAutoWriterRole({ role }));
  return [
    `CAPABILITY TABLE. Pick the narrowest role; an implementer is the fallback and comes back to you once when a narrower role fits ("roleReason" keeps it). Changes files: ${writers.join(', ')}; the others read only. Has a shell, for a task that runs a command: ${AUTO_COMMAND_ROLES.join(', ')}. A reviewer always joins a force push.`,
    ...roles.map((role) => roleRowOf({ role })),
  ].join('\n');
};
