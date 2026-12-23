// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TRANSCRIBE_CHIP_COPY } from '../../../../../../features/calendar/chip/transcribeChipCopy';
import { CALL_CHIP_SCENES } from './CallChipScene';

afterEach(cleanup);

const ROWS = [
  'soon',
  'countdown',
  'check-link',
  'offered',
  'notice',
  'model',
  'failed',
  'waiting',
  'message',
  'transcribing',
  'stop',
  'muted',
  'paused',
  'left',
  'unheard',
  'ending',
  'saved',
  'next-meeting',
] as const;

const PILLS: ReadonlyArray<string> = [
  'waiting',
  'message',
  'transcribing',
  'stop',
  'muted',
  'paused',
];

const draw = (id: string): void => {
  const scene = CALL_CHIP_SCENES[id];
  if (scene === undefined) {
    throw new Error(`no scene named ${id}`);
  }
  render(scene());
};

const shape = (): string | null =>
  document.querySelector('[data-call-chip]')?.getAttribute('data-call-chip') ?? null;

describe('the call chip scenes', () => {
  it('registers one scene per row of the design table, dark and light', () => {
    expect(Object.keys(CALL_CHIP_SCENES).sort()).toEqual(
      ROWS.flatMap((row) => [`call-chip-${row}`, `call-chip-${row}-light`]).sort(),
    );
  });

  it('draws a pill for a running transcript and a card for a decision, in both themes', () => {
    for (const row of ROWS) {
      for (const id of [`call-chip-${row}`, `call-chip-${row}-light`]) {
        draw(id);
        expect(shape()).toBe(PILLS.includes(row) ? 'pill' : 'card');
        cleanup();
      }
    }
  });

  it('draws the muted pill with Unmute mic in both themes', () => {
    for (const id of ['call-chip-muted', 'call-chip-muted-light']) {
      draw(id);
      screen.getByRole('button', { name: 'Unmute mic' });
      cleanup();
    }
  });

  it('applies the theme each scene names', () => {
    draw('call-chip-soon');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    cleanup();
    draw('call-chip-soon-light');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('fills at most one button on every card', () => {
    for (const row of ROWS) {
      draw(`call-chip-${row}`);
      expect(document.querySelectorAll('[data-variant="primary"]').length).toBeLessThanOrEqual(1);
      cleanup();
    }
  });

  it('shows the words of the table on the cards a reader decides on', () => {
    draw('call-chip-countdown');
    screen.getByText('in 42s');
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.joinLabel });
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.transcribeLabel });
    cleanup();

    draw('call-chip-offered');
    screen.getByText('Call in Chrome');
    cleanup();

    draw('call-chip-left');
    screen.getByText('Stops in 4:12');
    cleanup();

    draw('call-chip-ending');
    screen.getByText('Ending in 0:30');
    screen.getByText('The meeting is over');
    expect(screen.queryByRole('button', { name: TRANSCRIBE_CHIP_COPY.hideLabel })).toBeNull();
    cleanup();

    draw('call-chip-saved');
    screen.getByText('Northwind sync, 42 min');
  });

  it('shows the stop question, the message offer and the next meeting over a transcript', () => {
    draw('call-chip-stop');
    screen.getByText('12:04');
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.keepGoingLabel });
    cleanup();

    draw('call-chip-message');
    screen.getByText(TRANSCRIBE_CHIP_COPY.tellLine);
    screen.getByRole('button', { name: 'Copy message' });
    cleanup();

    draw('call-chip-next-meeting');
    screen.getByText('Acme review');
    screen.getByText('41:00');
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.joinLabel });
  });
});
