import { describe, expect, it } from 'vitest';
import { adhocCallOf } from './adhocCallOf';
import type { ChipCall, ChipState } from './callChipTypes';
import { callChipViewOf } from './callChipViewOf';

const START = new Date(2026, 11, 1, 14, 5).getTime();

const HUDDLE: ChipCall = adhocCallOf({
  family: {
    family: 'slack',
    label: 'Slack',
    kind: 'app',
    phase: 'present',
    episode: 1,
    startedAtMs: START,
    goneAtMs: null,
    isMeasured: false,
    canEndByPresence: false,
    canFollowMute: false,
  },
});

const SYNC: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: START,
  end: START + 30 * 60_000,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: START },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

type ViewParams = {
  readonly state: ChipState;
};

const viewOf = ({ state }: ViewParams) =>
  callChipViewOf({ state, waiting: [], heldCount: 0, canTranscribe: true, transcribe: null });

describe('callChipViewOf, a heard call', () => {
  it('shows the offer for a call with no event without a title or a host from a link', () => {
    expect(
      viewOf({ state: { kind: 'offered', call: HUDDLE, app: 'Slack', offeredAt: START } }),
    ).toEqual({
      kind: 'offered',
      app: 'Slack',
      startedAt: START,
      matchedTitle: null,
      offeredAt: START,
    });
  });

  it('names the event an offer matched', () => {
    const view = viewOf({
      state: { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START },
    });

    expect(view).toMatchObject({ kind: 'offered', matchedTitle: 'Harborline weekly sync' });
  });

  it('keeps Transcribe this call in the quiet view and offers no Return to call without a link', () => {
    const quiet = viewOf({ state: { kind: 'in-call', call: HUDDLE, joinedAt: START } });
    const joined = viewOf({ state: { kind: 'in-call', call: SYNC, joinedAt: START } });

    expect(quiet).toMatchObject({
      kind: 'in-call',
      end: null,
      canReturn: false,
      canTranscribe: true,
    });
    expect(joined).toMatchObject({ kind: 'in-call', end: SYNC.end, canReturn: true });
  });
});
