import { parseAutoDelegationRole } from '@goodboy/core/auto';
import { AGENT_KIND_META, kindForRole, type AgentKind } from '../../../agent-kind';

type Params = {
  readonly role: string;
};

type KindParams = {
  readonly value: string;
};

const knownKindOf = ({ value }: KindParams): AgentKind | null => {
  const entries = Object.keys(AGENT_KIND_META).filter(
    (key): key is AgentKind => key === value && Object.hasOwn(AGENT_KIND_META, key),
  );
  return entries[0] ?? null;
};

export const rowKindOf = ({ role }: Params): AgentKind => {
  const parsed = parseAutoDelegationRole({ role });
  return parsed === null
    ? (knownKindOf({ value: role }) ?? 'generic')
    : kindForRole({ role: parsed });
};
