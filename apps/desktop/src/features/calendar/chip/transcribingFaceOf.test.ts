import { describe, expect, it } from 'vitest';
import type { TranscribeView } from './callChipTranscribeTypes';
import { transcribingFaceOf } from './transcribingFaceOf';

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 1, 14, 5);

type Transcribing = Extract<TranscribeView, { kind: 'transcribing' }>;

const viewOf = (overrides: Partial<Transcribing>): Transcribing => ({
  kind: 'transcribing',
  meetingKey: 'northwind-sync',
  phase: 'live',
  elapsedMs: 12 * MINUTE,
  runningSince: NOW,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  reason: null,
  pane: null,
  noticeText: 'Heads up',
  heardAtMs: 0,
  ...overrides,
});

const transcribingFace = (overrides: Partial<Transcribing>) =>
  transcribingFaceOf({ view: viewOf(overrides), now: NOW });

describe('transcribingFaceOf, the pill behind a card', () => {
  it('gives the card of a lost source the running pill its x goes back to', () => {
    for (const phase of ['mic-only', 'call-only'] as const) {
      const face = transcribingFace({ phase, pane: 'microphone' });

      expect(face).toMatchObject({
        kind: 'card',
        close: { kind: 'dismiss' },
        pill: {
          kind: 'pill',
          meetingKey: 'northwind-sync',
          dot: 'live',
          clock: { elapsedMs: 12 * MINUTE, runningSince: NOW },
          control: 'pause',
          canStop: true,
        },
      });
    }
  });

  it('gives You left the call the paused pill, with resume and stop', () => {
    const face = transcribingFace({ phase: 'paused', pauseCause: 'left', runningSince: null });

    expect(face).toMatchObject({
      kind: 'card',
      close: { kind: 'dismiss' },
      pill: { kind: 'pill', dot: 'paused', control: 'resume', canStop: true },
    });
  });

  it('gives no pill to a card that has no x of its own to go back from', () => {
    const ending = transcribingFace({
      callEnd: { reason: 'over', warnAt: NOW - 1, stopAt: NOW + 30_000 },
    });
    const failed = transcribingFace({ phase: 'failed' });

    expect(ending).toMatchObject({ kind: 'card', close: null, pill: null });
    expect(failed).toMatchObject({ kind: 'card', pill: null });
  });
});

describe('transcribingFaceOf, the mic button of the pill', () => {
  it('offers Mute mic on a live pill and Unmute mic once the snapshot says muted', () => {
    expect(transcribingFace({})).toMatchObject({ mic: { isMuted: false, isDisabled: false } });
    expect(transcribingFace({ isMicPaused: true })).toMatchObject({
      mic: { isMuted: true, isDisabled: false },
    });
  });

  it('keeps the button, disabled, on a paused pill so the pill keeps its width', () => {
    expect(transcribingFace({ phase: 'paused', isMicPaused: true })).toMatchObject({
      control: 'resume',
      mic: { isMuted: true, isDisabled: true },
    });
  });

  it('has no mic button while waiting for the call or saving', () => {
    expect(transcribingFace({ phase: 'waiting' })).toMatchObject({ mic: null });
    expect(transcribingFace({ phase: 'writing' })).toMatchObject({ mic: null });
  });

  it('gives the pill behind a lost source card the mute state too', () => {
    const face = transcribingFace({ phase: 'call-only', pane: 'microphone', isMicPaused: true });

    expect(face).toMatchObject({
      kind: 'card',
      pill: { mic: { isMuted: true, isDisabled: false } },
    });
  });
});
