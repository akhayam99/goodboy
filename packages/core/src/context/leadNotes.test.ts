import type { ContextSlot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { LEAD_NOTES_BUDGETS } from './budgets';
import { leadNotesBlockOf } from './leadNotes';

type SlotParams = Readonly<{
  key: string;
  value: string;
}>;

const slot = ({ key, value }: SlotParams): ContextSlot => ({ key, value, enabled: true });

describe('leadNotesBlockOf', () => {
  it('writes the five fixed headings in order, empty ones as a dot', () => {
    const text = leadNotesBlockOf({ slots: [] });
    const headings = text.split('\n').filter((line) => line.startsWith('## '));

    expect(headings).toEqual([
      '## Goal',
      '## Decided',
      '## Constraints you stated',
      '## Open questions',
      '## What failed and why',
    ]);
    expect(text).toContain('## Goal\n·');
  });

  it('keeps the goal, the decisions and both Lead sections of the summary', () => {
    const text = leadNotesBlockOf({
      slots: [
        slot({ key: 'goal', value: 'Pause a subscription in payments-api.' }),
        slot({ key: 'decisions', value: '- D2 Webhook carries paused' }),
        slot({ key: 'open_questions', value: '- Which plan tiers?' }),
        slot({
          key: 'last_output_summary',
          value:
            '#### Constraints\n- Do not touch ledger-core\n\n#### Failed\n- Retry in notify-relay: it doubled mails',
        }),
      ],
    });

    expect(text).toContain('## Goal\nPause a subscription in payments-api.');
    expect(text).toContain('## Decided\n- D2 Webhook carries paused');
    expect(text).toContain('## Constraints you stated\n- Do not touch ledger-core');
    expect(text).toContain('## What failed and why\n- Retry in notify-relay: it doubled mails');
    expect(text).toContain('## Open questions\n- Which plan tiers?');
  });

  it('shows an older summary apart instead of calling it a failure', () => {
    const text = leadNotesBlockOf({
      slots: [slot({ key: 'last_output_summary', value: '#### Learned\n- The queue is slow' })],
    });

    expect(text).toContain('## Earlier summary\n#### Learned\n- The queue is slow');
    expect(text).toContain('## What failed and why\n·');
  });

  it('cuts a section over its budget on a line and says so', () => {
    const lines = Array.from(
      { length: 200 },
      (_, index) => `- D${index} a decision of some length`,
    );
    const text = leadNotesBlockOf({ slots: [slot({ key: 'decisions', value: lines.join('\n') })] });
    const decided = text.split('## ')[2] ?? '';

    expect(decided.length).toBeLessThanOrEqual(LEAD_NOTES_BUDGETS.decided + 'Decided\n'.length);
    expect(decided).toContain('- ...');
  });

  it('leaves out a slot that is switched off', () => {
    const text = leadNotesBlockOf({ slots: [{ key: 'goal', value: 'Hidden', enabled: false }] });

    expect(text).not.toContain('Hidden');
  });
});
