import { AUTO_BRIEF_VERSION } from '@goodboy/core/auto';
import { SLOT_KEYS, type SlotKey } from '@goodboy/core/context';
import type { AgentRole } from '@goodboy/types';
import { briefSlotsOf } from '../../../../store/slices/turn/sharedContext/briefSlotsOf';
import { NAMES } from '../../../../shared/utils/names';
import { ROLE_LABEL } from '../../agent-kind';

export type ContextReader = {
  readonly key: string;
  readonly label: string;
  readonly who: string;
  readonly gets: string;
  readonly also: string | null;
  readonly slots: ReadonlyArray<SlotKey>;
  readonly isLead: boolean;
};

type Params = {
  readonly roles: ReadonlyArray<AgentRole>;
  readonly roleSlots: Readonly<Record<AgentRole, ReadonlyArray<SlotKey>>>;
};

type NamesParams = {
  readonly names: ReadonlyArray<string>;
};

const LEAD_ROLE: AgentRole = 'auto';

export const EVERYTHING: ContextReader = {
  key: 'everything',
  label: 'Everything',
  who: 'the agents',
  gets: 'Agents get',
  also: null,
  slots: SLOT_KEYS,
  isLead: false,
};

const LEAD_CHILD_SLOTS: ReadonlyArray<SlotKey> =
  briefSlotsOf({
    input: { origin: 'delegation', briefVersion: AUTO_BRIEF_VERSION },
    confinedRole: 'implementer',
    childTurn: null,
    slots: undefined,
  }) ?? SLOT_KEYS;

const listed = ({ names }: NamesParams): string =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export const contextReadersOf = ({ roles, roleSlots }: Params): ReadonlyArray<ContextReader> => {
  const groups = new Map<string, { slots: ReadonlyArray<SlotKey>; roles: Array<AgentRole> }>();
  for (const role of roles) {
    const slots = SLOT_KEYS.filter((key) => roleSlots[role].includes(key));
    const group = groups.get(slots.join()) ?? { slots, roles: [] };
    group.roles.push(role);
    groups.set(slots.join(), group);
  }
  groups.delete(SLOT_KEYS.join());
  return [
    EVERYTHING,
    {
      key: 'lead',
      label: NAMES.lead,
      who: `the ${NAMES.lead}`,
      gets: `The ${NAMES.lead} gets`,
      also: null,
      slots: roleSlots[LEAD_ROLE],
      isLead: true,
    },
    ...[...groups.values()].map(({ slots, roles: [first, ...others] }) => {
      const label = first === undefined ? '' : ROLE_LABEL[first];
      const names = others.map((role) => ROLE_LABEL[role]);
      return {
        key: label.toLowerCase(),
        label,
        who: `the ${label}`,
        gets: `The ${label} gets`,
        also: names.length === 0 ? null : `Same for ${listed({ names })}.`,
        slots,
        isLead: false,
      };
    }),
    {
      key: 'lead-child',
      label: `Started by the ${NAMES.lead}`,
      who: 'these agents',
      gets: `Agents the ${NAMES.lead} starts get`,
      also: `The ${NAMES.lead} writes the rest for each of them.`,
      slots: LEAD_CHILD_SLOTS,
      isLead: false,
    },
  ];
};
