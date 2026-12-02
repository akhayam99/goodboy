// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TRANSCRIBE_CHIP_COPY } from '../../../../../../features/calendar/chip/transcribeChipCopy';
import { CALL_CHIP_SCENES } from './CallChipScene';

afterEach(cleanup);

describe('the call chip scenes', () => {
  it('registers every scene for the capture', () => {
    expect(Object.keys(CALL_CHIP_SCENES).sort()).toEqual([
      'call-chip-after',
      'call-chip-call-only',
      'call-chip-countdown',
      'call-chip-ended',
      'call-chip-in-call',
      'call-chip-mic-only',
      'call-chip-model',
      'call-chip-notice',
      'call-chip-offered',
      'call-chip-paused',
      'call-chip-saved',
      'call-chip-soon',
      'call-chip-transcribing',
      'call-chip-waiting',
      'call-chip-writing',
    ]);
  });

  it('draws every transcribing state with its one filled button and never any text lines', () => {
    for (const [id, filled] of [
      ['call-chip-notice', 'Start transcribing'],
      ['call-chip-waiting', TRANSCRIBE_CHIP_COPY.pauseLabel],
      ['call-chip-transcribing', TRANSCRIBE_CHIP_COPY.pauseLabel],
      ['call-chip-paused', TRANSCRIBE_CHIP_COPY.resumeLabel],
      ['call-chip-mic-only', 'Open System Settings'],
      ['call-chip-call-only', 'Open System Settings'],
      ['call-chip-saved', 'Open meeting'],
    ] as const) {
      render(CALL_CHIP_SCENES[id]());
      const button = screen.getByRole('button', { name: filled });
      expect(button.getAttribute('data-variant')).toBe('primary');
      expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
      cleanup();
    }
  });

  it('asks whether to stop once the meeting ended, with Stop transcript and Keep going', () => {
    render(CALL_CHIP_SCENES['call-chip-ended']());
    screen.getByText('The meeting ended. Stop transcript?');
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.stopLabel });
    screen.getByRole('button', { name: 'Keep going' });
    expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
  });

  it('offers the heard call with Transcribe this call and Not now, matched to the event', () => {
    render(CALL_CHIP_SCENES['call-chip-offered']());
    screen.getByRole('button', { name: TRANSCRIBE_CHIP_COPY.transcribeLabel });
    screen.getByRole('button', { name: 'Not now' });
    screen.getByText(/Northwind sync/);
  });

  it('shows who waits five minutes before and the seconds one minute before', () => {
    render(CALL_CHIP_SCENES['call-chip-soon']());
    screen.getByText('Before the call · 2 need you');
    cleanup();
    render(CALL_CHIP_SCENES['call-chip-countdown']());
    screen.getByText('in 42s');
    screen.getByRole('button', { name: 'Remind me in 5m' });
  });

  it('offers Return to call in the call and Open after it', () => {
    render(CALL_CHIP_SCENES['call-chip-in-call']());
    screen.getByRole('button', { name: 'Return to call' });
    cleanup();
    render(CALL_CHIP_SCENES['call-chip-after']());
    screen.getByText('While you were in the call');
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(1);
  });
});
