import { AUTO_BRIEF_VERSION } from '@goodboy/core/auto';
import {
  budgetedSlotsOf,
  isSlotKey,
  PREAMBLE_SLOT_TOTAL_BUDGET,
  SLOT_KEYS,
  type SentPart,
  type SlotKey,
} from '@goodboy/core/context';
import type { AgentRole, ContextSlot } from '@goodboy/types';
import { ROLE_SLOTS } from '../../../context/slotRouting';
import { briefSlotsOf } from '../../../../store/slices/turn/briefSlotsOf';
import { estimateTokens } from '../../../../shared/utils/estimate-tokens';
import { NAMES } from '../../../../shared/utils/names';
import { CONTEXT_SECTION_LABEL } from '../../contextSections';
import { rolesLabelOf, SHOWN_ROLES } from '../../roleVisibility';

export type SendPart = {
  readonly key: SlotKey;
  readonly label: string;
  readonly tokens: number;
  readonly isEmpty: boolean;
};

export type SendRow = {
  readonly key: string;
  readonly label: string;
  readonly parts: ReadonlyArray<SendPart>;
  readonly tokens: number;
};

export type SendModel = {
  readonly rows: ReadonlyArray<SendRow>;
  readonly leadChild: SendRow;
  readonly limitChars: number;
};

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
};

type PartParams = {
  readonly key: SlotKey;
  readonly part: SentPart | undefined;
};

type RowParams = {
  readonly key: string;
  readonly label: string;
  readonly keys: ReadonlyArray<SlotKey>;
  readonly sent: ReadonlyArray<ContextSlot>;
};

type RoleGroup = {
  readonly keys: ReadonlyArray<SlotKey>;
  readonly roles: Array<AgentRole>;
};

const PART_LABEL: Readonly<Record<SlotKey, string>> = {
  goal: NAMES.goal,
  decisions: NAMES.decisions,
  open_questions: 'Open questions',
  files_touched: 'Files touched',
  last_output_summary: CONTEXT_SECTION_LABEL.summary,
};

const LEAD_CHILD_KEYS: ReadonlyArray<SlotKey> =
  briefSlotsOf({
    input: { origin: 'delegation', briefVersion: AUTO_BRIEF_VERSION },
    confinedRole: 'implementer',
    childTurn: null,
    slots: undefined,
  }) ?? [];

const sendPartOf = ({ key, part }: PartParams): SendPart => {
  const isEmpty = part === undefined || part.sent.length === 0;
  return {
    key,
    label: PART_LABEL[key],
    tokens: isEmpty ? 0 : estimateTokens(part.text),
    isEmpty,
  };
};

const sendRowOf = ({ key, label, keys, sent }: RowParams): SendRow => {
  const routed = sent.filter((slot) => isSlotKey(slot.key) && keys.includes(slot.key));
  const { text, parts } =
    routed.length > 0 ? budgetedSlotsOf({ slots: routed }) : { text: '', parts: [] };
  return {
    key,
    label,
    parts: keys.map((slotKey) =>
      sendPartOf({ key: slotKey, part: parts.find((part) => part.key === slotKey) }),
    ),
    tokens: estimateTokens(text),
  };
};

export const sendRowsOf = ({ slots }: Params): SendModel => {
  const sent = slots.filter((slot) => slot.enabled !== false && isSlotKey(slot.key));
  const groups = new Map<string, RoleGroup>();
  for (const role of SHOWN_ROLES) {
    const keys = SLOT_KEYS.filter((key) => ROLE_SLOTS[role].includes(key));
    const id = keys.join('|');
    const group = groups.get(id) ?? { keys, roles: [] };
    group.roles.push(role);
    groups.set(id, group);
  }
  const rows = [...groups.values()].map(({ keys, roles }) =>
    sendRowOf({ key: roles.join('|'), label: rolesLabelOf({ roles }), keys, sent }),
  );
  const leadChild = sendRowOf({
    key: 'lead-child',
    label: `${NAMES.lead} children`,
    keys: LEAD_CHILD_KEYS,
    sent,
  });
  return { rows, leadChild, limitChars: PREAMBLE_SLOT_TOTAL_BUDGET };
};
