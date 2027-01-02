import type { ContextSlot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { LEAD_NOTES_BUDGETS, PREAMBLE_SLOT_TOTAL_BUDGET } from './budgets';
import { leadNotesOf } from './leadNotesOf';
import { NOTED_FRAME_CHARS } from './voicedTextOf';

const WITH_FRAME = PREAMBLE_SLOT_TOTAL_BUDGET + NOTED_FRAME_CHARS;

type SlotParams = Readonly<{
  key: string;
  value: string;
}>;

const slot = ({ key, value }: SlotParams): ContextSlot => ({ key, value, enabled: true });

describe('leadNotesOf', () => {
  it('writes the five fixed headings in order, empty ones as a dot', () => {
    const { text } = leadNotesOf({ slots: [] });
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
    const { text } = leadNotesOf({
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
    const { text } = leadNotesOf({
      slots: [slot({ key: 'last_output_summary', value: '#### Learned\n- The queue is slow' })],
    });

    expect(text).toContain('## Earlier summary\n#### Learned\n- The queue is slow');
    expect(text).toContain('## What failed and why\n·');
  });

  it('sends a long list of decisions whole while the other notes leave room', () => {
    const lines = Array.from({ length: 40 }, (_, index) => `- D${index} a decision of some length`);
    const value = lines.join('\n');
    const { text, parts } = leadNotesOf({
      slots: [
        slot({ key: 'goal', value: 'Pause a subscription' }),
        slot({ key: 'decisions', value }),
      ],
    });

    expect(value.length).toBeGreaterThan(LEAD_NOTES_BUDGETS.decided);
    expect(text).toContain(value);
    expect(parts.flatMap((part) => part.leftOut)).toEqual([]);
  });

  it('never passes the ceiling, serves the decisions before an old summary and names what it cut', () => {
    const lines = Array.from(
      { length: 120 },
      (_, index) => `- D${index} a decision of some length`,
    );
    const { text, parts } = leadNotesOf({
      slots: [
        slot({ key: 'decisions', value: lines.join('\n') }),
        slot({
          key: 'last_output_summary',
          value: `#### Learned\n${lines.join('\n')}`,
        }),
      ],
    });
    const partOf = (key: string) => parts.find((part) => part.key === key);

    expect(text.length).toBeLessThanOrEqual(WITH_FRAME);
    expect(text).toContain('- ...');
    expect(partOf('decided')?.leftOut).toEqual([]);
    expect(partOf('earlier')?.leftOut.length).toBeGreaterThan(0);
  });

  it('leaves out a slot that is switched off', () => {
    const { text } = leadNotesOf({ slots: [{ key: 'goal', value: 'Hidden', enabled: false }] });

    expect(text).not.toContain('Hidden');
  });
});
