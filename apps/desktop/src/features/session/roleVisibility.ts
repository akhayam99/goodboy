import { SLOT_KEYS, type SlotKey } from '@goodboy/core/context';
import type { AgentRole } from '@goodboy/types';
import { ROLE_SLOTS } from '../context/slotRouting';
import { ROLE_LABEL } from './agent-kind';

export type Visibility = {
  readonly summary: string;
  readonly note: string;
};

const SINGLE_ORDER: ReadonlyArray<AgentRole> = [
  'planner',
  'implementer',
  'investigator',
  'reviewer',
  'scout',
  'docs',
  'resolver',
];

const GROUP_ORDER: ReadonlyArray<AgentRole> = [
  'custom',
  'tester',
  'report',
  'scribe',
  'wireframe',
  'rewriter',
];

const readsEverything = ({ role }: { readonly role: AgentRole }): boolean =>
  SLOT_KEYS.every((slot) => ROLE_SLOTS[role].includes(slot));

const HIDDEN_ROLES: ReadonlyArray<AgentRole> = ['ci-debugger', 'ci-fixer', 'git', 'auto'];

const ALL_ROLES = (Object.keys(ROLE_SLOTS) as ReadonlyArray<AgentRole>).filter(
  (role) => !HIDDEN_ROLES.includes(role),
);

const GROUPED: ReadonlyArray<AgentRole> = [
  ...GROUP_ORDER.filter((role) => readsEverything({ role })),
  ...ALL_ROLES.filter(
    (role) =>
      !GROUP_ORDER.includes(role) && !SINGLE_ORDER.includes(role) && readsEverything({ role }),
  ),
];

const SINGLES: ReadonlyArray<AgentRole> = [
  ...SINGLE_ORDER,
  ...ALL_ROLES.filter((role) => !SINGLE_ORDER.includes(role) && !GROUPED.includes(role)),
];

export const SHOWN_ROLES: ReadonlyArray<AgentRole> = [...SINGLES, ...GROUPED];

type SlotParams = {
  readonly slot: SlotKey;
};

export const slotVisibility = ({ slot }: SlotParams): Visibility => {
  const left = SINGLES.filter((role) => !ROLE_SLOTS[role].includes(slot)).map(
    (role) => ROLE_LABEL[role],
  );
  return {
    summary: left.length === 0 ? 'All roles' : `All roles except ${left.join(', ')}`,
    note: slot === 'goal' ? 'Agents only.' : 'Agents only. Lead children read only their brief.',
  };
};
