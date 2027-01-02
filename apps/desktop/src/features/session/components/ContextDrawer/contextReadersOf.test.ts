// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LEAD_SLOT_KEYS, SLOT_KEYS } from '@goodboy/core/context';
import type { ContextSlot } from '@goodboy/types';
import { contextPreambleParts } from '../../../../store/slices/turn/preamble';
import { shownTokensOf } from '../../../../shared/utils/shownTokensOf';
import { ROLE_SLOTS } from '../../../context/slotRouting';
import { SHOWN_ROLES } from '../../roleVisibility';
import { contextReadOf } from './contextReadOf';
import { contextReadersOf } from './contextReadersOf';

const READERS = contextReadersOf({ roles: SHOWN_ROLES, roleSlots: ROLE_SLOTS });

const SLOTS: ReadonlyArray<ContextSlot> = [
  { key: 'goal', value: 'Credit each invoice once.', enabled: true },
  {
    key: 'decisions',
    value: Array.from({ length: 60 }, (_, index) =>
      `- D${60 - index} Northwind rule `.padEnd(200, 'x'),
    ).join('\n'),
    enabled: true,
  },
  { key: 'last_output_summary', value: '#### State\n- The credit is fixed', enabled: true },
  { key: 'files_touched', value: '- payments-api/src/postCredit.ts', enabled: true },
  { key: 'open_questions', value: '- Which failures count?', enabled: true },
];

describe('who reads the page', () => {
  it('names each group once and says who else is in it', () => {
    expect(READERS.map(({ label, also }) => [label, also])).toEqual([
      ['Everything', null],
      ['Lead', null],
      ['Planner', null],
      ['Implementer', 'Same for Debugger and Reviewer.'],
      ['Scout', 'Same for Docs.'],
      ['Resolver', null],
      ['Started by the Lead', 'The Lead writes the rest for each of them.'],
    ]);
  });

  it('leaves no role out: a reader for each set, Everything for the rest', () => {
    for (const role of SHOWN_ROLES) {
      const slots = SLOT_KEYS.filter((key) => ROLE_SLOTS[role].includes(key));
      expect(READERS.some((reader) => !reader.isLead && reader.slots.join() === slots.join())).toBe(
        true,
      );
    }
    expect(READERS.find((reader) => reader.isLead)?.slots).toEqual(LEAD_SLOT_KEYS);
  });

  it('gives a role with a new set its own group, and joins one with a known set', () => {
    const alone = contextReadersOf({
      roles: SHOWN_ROLES,
      roleSlots: { ...ROLE_SLOTS, docs: ['goal', 'open_questions'] },
    });
    expect(alone.map(({ label }) => label)).toContain('Docs');
    const joined = contextReadersOf({
      roles: SHOWN_ROLES,
      roleSlots: { ...ROLE_SLOTS, docs: ROLE_SLOTS.resolver },
    });
    expect(joined.find(({ label }) => label === 'Docs')?.also).toBe('Same for Resolver.');
  });
});

const VOICES = { decided: null, ownKeys: ['goal' as const], ownHeadings: [] };

describe('what a reader gets', () => {
  it.each(READERS.map((reader) => reader))('weighs what the turn sends to $label', (reader) => {
    const [shared] = contextPreambleParts({
      sharedSlots: SLOTS,
      slotFilter: reader.slots,
      isLead: reader.isLead,
      voices: VOICES,
    });
    expect(shared?.name).toBe('shared');

    expect(contextReadOf({ reader, slots: SLOTS }).tokens).toBe(
      shownTokensOf({ text: shared?.text ?? '' }),
    );
  });

  it.each(READERS.filter((reader) => reader.slots.includes('decisions')))(
    'tells $label apart the decisions sent from the ones left out',
    (reader) => {
      const [shared] = contextPreambleParts({
        sharedSlots: SLOTS,
        slotFilter: reader.slots,
        isLead: reader.isLead,
      });
      const { leftOut } = contextReadOf({ reader, slots: SLOTS });

      expect(leftOut.decisions.length).toBeGreaterThan(0);
      expect(leftOut.decisions.filter((line) => (shared?.text ?? '').includes(line))).toEqual([]);
      expect(leftOut.goal).toEqual([]);
    },
  );
});
