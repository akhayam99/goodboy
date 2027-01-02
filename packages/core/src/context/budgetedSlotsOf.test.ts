import type { ContextSlot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { PREAMBLE_SLOT_TOTAL_BUDGET, SLOT_BUDGETS } from './budgets';
import { budgetedSlotsOf } from './budgetedSlotsOf';
import { NOTED_FRAME_CHARS } from './voicedTextOf';
import { SLOT_KEYS } from './slots';

const WITH_FRAME = PREAMBLE_SLOT_TOTAL_BUDGET + NOTED_FRAME_CHARS;

type Params = {
  readonly key: string;
  readonly value: string;
};

type LinesParams = {
  readonly count: number;
  readonly length: number;
  readonly name: string;
};

const linesOf = ({ count, length, name }: LinesParams): string =>
  Array.from({ length: count }, (_, index) => `- ${name} ${index} ${'x'.repeat(length)}`).join(
    '\n',
  );

const slot = ({ key, value }: Params): ContextSlot => ({ key, value, enabled: true });

describe('budgetedSlotsOf', () => {
  it('keeps the newest decision lines, which the ledger writes first, and marks pending compaction', () => {
    const established = '- D1 established decision';
    const latest = '- D3 latest decision';
    const filler = '- D2 x'.repeat(PREAMBLE_SLOT_TOTAL_BUDGET);
    const { text: output } = budgetedSlotsOf({
      slots: [slot({ key: 'decisions', value: `${latest}\n${filler}\n${established}` })],
    });

    expect(output).toContain(latest);
    expect(output).toContain('- ...');
    expect(output).not.toContain(established);
  });

  it('cuts a single line longer than the whole room and fills the room with it', () => {
    const decision = 'd'.repeat(PREAMBLE_SLOT_TOTAL_BUDGET * 2);
    const { text: output } = budgetedSlotsOf({
      slots: [slot({ key: 'decisions', value: decision })],
    });

    expect(output).toContain(`## decisions\n${'d'.repeat(SLOT_BUDGETS.decisions)}`);
    expect(output).toContain('d\n- ...');
    expect(output).toHaveLength(WITH_FRAME);
  });

  it('keeps the most recent file paths when truncating', () => {
    const oldest = 'src/oldest.ts';
    const newest = 'src/newest.ts';
    const filler = `src/${'x'.repeat(PREAMBLE_SLOT_TOTAL_BUDGET)}.ts`;
    const { text: output } = budgetedSlotsOf({
      slots: [slot({ key: 'files_touched', value: `${oldest}\n${filler}\n${newest}` })],
    });

    expect(output).not.toContain(oldest);
    expect(output).toContain(newest);
    expect(output).toContain('- ...');
  });

  it('renders every slot at its per-slot budget without omitting a section', () => {
    const { text: output } = budgetedSlotsOf({
      slots: [
        slot({ key: 'goal', value: 'g'.repeat(SLOT_BUDGETS.goal) }),
        slot({ key: 'decisions', value: 'd'.repeat(SLOT_BUDGETS.decisions) }),
        slot({ key: 'open_questions', value: 'q'.repeat(SLOT_BUDGETS.open_questions) }),
        slot({ key: 'files_touched', value: 'f'.repeat(SLOT_BUDGETS.files_touched) }),
        slot({
          key: 'last_output_summary',
          value: 's'.repeat(SLOT_BUDGETS.last_output_summary),
        }),
      ],
    });

    expect(output.length).toBeLessThanOrEqual(WITH_FRAME);
    expect(output).toContain('g'.repeat(SLOT_BUDGETS.goal));
    expect(output).toContain('d'.repeat(SLOT_BUDGETS.decisions));
    expect(output).toContain('f'.repeat(SLOT_BUDGETS.files_touched));
    expect(output).toContain('q'.repeat(SLOT_BUDGETS.open_questions));
    expect(output).toContain('s'.repeat(SLOT_BUDGETS.last_output_summary));
  });

  it('gives a long list of decisions the room the other parts leave free', () => {
    const decisions = linesOf({ count: 20, length: 150, name: 'decision' });
    const { text, parts } = budgetedSlotsOf({
      slots: [
        slot({ key: 'goal', value: 'Credit a webhook once in payments-api' }),
        slot({ key: 'decisions', value: decisions }),
        slot({ key: 'last_output_summary', value: '#### State\nThe credit is fixed.' }),
      ],
    });

    expect(decisions.length).toBeGreaterThan(SLOT_BUDGETS.decisions * 2);
    expect(text).toContain(decisions);
    expect(parts.every((part) => part.leftOut.length === 0)).toBe(true);
  });

  it('cuts nothing while the whole text fits in the room', () => {
    const slots = [
      slot({ key: 'goal', value: 'g'.repeat(SLOT_BUDGETS.goal + 40) }),
      slot({ key: 'decisions', value: linesOf({ count: 12, length: 150, name: 'decision' }) }),
      slot({ key: 'open_questions', value: linesOf({ count: 8, length: 120, name: 'question' }) }),
      slot({
        key: 'last_output_summary',
        value: linesOf({ count: 20, length: 120, name: 'state' }),
      }),
    ];
    const { text, parts } = budgetedSlotsOf({ slots });

    expect(text).not.toContain('- ...');
    expect(parts.flatMap((part) => part.leftOut)).toEqual([]);
    slots.forEach(({ value }) => expect(text).toContain(value));
  });

  it('serves the decisions before the summary when both need more room', () => {
    const { parts } = budgetedSlotsOf({
      slots: [
        slot({ key: 'decisions', value: linesOf({ count: 30, length: 90, name: 'decision' }) }),
        slot({
          key: 'last_output_summary',
          value: linesOf({ count: 40, length: 90, name: 'state' }),
        }),
      ],
    });
    const leftOutOf = (key: string) => parts.find((part) => part.key === key)?.leftOut.length;

    expect(leftOutOf('decisions')).toBe(0);
    expect(leftOutOf('last_output_summary')).toBeGreaterThan(0);
  });

  it.each([1, 7, 40, 400])(
    'never passes the room and says what it left out, with lines of %i characters',
    (length) => {
      const slots = SLOT_KEYS.map((key) =>
        slot({ key, value: linesOf({ count: 300, length, name: key }) }),
      );
      const { text, parts } = budgetedSlotsOf({ slots });

      expect(text.length).toBeLessThanOrEqual(WITH_FRAME);
      parts.forEach((part) => {
        const all = slots.find((candidate) => candidate.key === part.key)?.value.split('\n') ?? [];
        const isNewestLast = part.key === 'files_touched';
        const whole = part.sent.filter((line) => all.includes(line));
        expect(isNewestLast ? [...part.leftOut, ...whole] : [...whole, ...part.leftOut]).toEqual(
          all,
        );
        expect(text).toContain(part.sent.join('\n'));
        part.leftOut.forEach((line) => expect(text.split('\n')).not.toContain(line));
      });
    },
  );

  it('keeps the start of the newest file path when it alone is too long', () => {
    const { parts } = budgetedSlotsOf({
      slots: [
        slot({
          key: 'files_touched',
          value: `src/old.ts\nsrc/${'n'.repeat(PREAMBLE_SLOT_TOTAL_BUDGET)}.ts`,
        }),
      ],
    });

    expect(parts.find((part) => part.key === 'files_touched')?.sent[0]).toMatch(/^src\/n+$/);
  });
});
