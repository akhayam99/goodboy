// @vitest-environment node
import { describe, expect, expectTypeOf, it } from 'vitest';
import { LEAD_SLOT_KEYS, SLOT_KEYS, type SlotKey } from '@goodboy/core/context';
import { ROLE_REGISTRY } from '@goodboy/core/roles';
import type { AgentRole, ContextSlot } from '@goodboy/types';
import { joinDeliveryParts } from '@goodboy/core/auto';
import { contextPreambleParts } from '../../store/slices/turn/preamble';
import { ROLE_SLOTS } from './slotRouting';

const ROLES = Object.keys(ROLE_REGISTRY) as ReadonlyArray<AgentRole>;

const FULL_SLOTS: ReadonlyArray<ContextSlot> = SLOT_KEYS.map((key) => ({
  key,
  value: `${key} value for Harborline`,
  enabled: true,
}));

const preambleFor = ({ role }: { readonly role: AgentRole }) =>
  joinDeliveryParts({
    parts: contextPreambleParts({
      sharedSlots: FULL_SLOTS,
      slotFilter: ROLE_SLOTS[role],
      isLead: role === 'auto',
    }),
  });

describe('ROLE_SLOTS', () => {
  it('has one explicit entry per role in the registry', () => {
    expect([...Object.keys(ROLE_SLOTS)].sort()).toEqual([...ROLES].sort());
    expectTypeOf(ROLE_SLOTS).toEqualTypeOf<Readonly<Record<AgentRole, ReadonlyArray<SlotKey>>>>();
  });

  it('only references valid slot keys', () => {
    const valid = new Set<string>(SLOT_KEYS);
    for (const slots of Object.values(ROLE_SLOTS)) {
      expect(slots.every((key) => valid.has(key))).toBe(true);
    }
  });

  it('gives the generalist every slot, explicitly', () => {
    expect(ROLE_SLOTS.custom).toEqual(SLOT_KEYS);
  });

  it('gives the Lead the four slots its notes are written from, and not the files', () => {
    expect(ROLE_SLOTS.auto).toEqual(LEAD_SLOT_KEYS);
    expect(preambleFor({ role: 'auto' })).toContain('## Constraints you stated');
    expect(preambleFor({ role: 'auto' })).not.toContain('files touched value for Harborline');
  });

  it('shows the reviewer the decisions and the scout only the goal and the last output', () => {
    expect(preambleFor({ role: 'reviewer' })).toContain('decisions value for Harborline');
    expect(preambleFor({ role: 'scout' })).not.toContain('decisions value for Harborline');
    expect(ROLE_SLOTS.scout).toEqual(['goal', 'last_output_summary']);
  });
});
