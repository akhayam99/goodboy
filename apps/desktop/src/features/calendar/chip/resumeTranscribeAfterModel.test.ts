// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CallPresenceFamily, MeetingRecorderSnapshot } from '@goodboy/types';
import type { ChipCall } from './callChipTypes';

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  discard: vi.fn(),
  report: vi.fn(),
}));

vi.mock('../../meeting-recorder/meetingRecorderCommands', () => ({
  meetingRecorderCommands: { start: mocks.start },
}));
vi.mock('./discardEmptyAdHocMeeting', () => ({ discardEmptyAdHocMeeting: mocks.discard }));
vi.mock('./reportChipError', () => ({ reportChipError: mocks.report }));

import { callNoticeMemo } from '../../meeting-recorder/callNoticeMemo';
import { useCallQuietStore } from '../../notifications/away/callQuietStore';
import { adhocCallOf } from './adhocCallOf';
import { useCallChipRecorderStore } from './callChipRecorderStore';
import { useCallChipStore } from './callChipStore';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { useCallOfferStore } from './callOfferStore';
import { useCallPresenceStore } from './callPresenceStore';
import { resumeTranscribeAfterModel } from './resumeTranscribeAfterModel';

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 1, 14, 5);

const SYNC: ChipCall = {
  id: 'northwind-sync',
  title: 'Northwind sync',
  start: NOW - 5 * MINUTE,
  end: NOW + 25 * MINUTE,
  key: { sourceId: null, eventUid: 'northwind-sync', occurrenceDate: NOW - 5 * MINUTE },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const SLACK: CallPresenceFamily = {
  family: 'slack',
  label: 'Slack',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: NOW - 2 * MINUTE,
  goneAtMs: null,
  isMeasured: true,
  canEndByPresence: true,
  canFollowMute: false,
};

const HUDDLE = adhocCallOf({ family: SLACK });

const snapshotOf = (overrides: Partial<MeetingRecorderSnapshot>): MeetingRecorderSnapshot => ({
  state: 'idle',
  revision: 1,
  meetingKey: null,
  elapsedMs: 0,
  mic: 'off',
  system: 'off',
  failure: null,
  notice: null,
  hasHeardCall: false,
  engine: 'ready',
  segmentCount: 0,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
  ...overrides,
});

type HeardParams = {
  readonly families: ReadonlyArray<CallPresenceFamily>;
};

const hear = ({ families }: HeardParams): void => {
  useCallPresenceStore.setState({ snapshot: { revision: 2, isWatching: true, families } });
};

type AskedParams = {
  readonly call: ChipCall;
};

const ask = ({ call }: AskedParams): void => {
  useCallChipStore.setState({ state: { kind: 'countdown', call } });
  useCallChipTranscribeStore.setState({
    intent: { kind: 'model', meetingKey: 'meeting-1', title: call.title },
    pendingStart: { meetingKey: 'meeting-1', call },
    adhocMeetingKeys: [],
  });
};

const resume = (): Promise<void> =>
  resumeTranscribeAfterModel({ meetingKey: 'meeting-1', now: NOW });

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    mock.mockReset();
  }
  mocks.start.mockResolvedValue(snapshotOf({ state: 'recording', meetingKey: 'meeting-1' }));
  mocks.discard.mockResolvedValue(undefined);
  callNoticeMemo.clear();
  callNoticeMemo.write(true);
  useCallQuietStore.setState({ quiet: null, held: [] });
  useCallOfferStore.setState({ handled: [], answered: [], active: null, silencedUntil: 0 });
  useCallPresenceStore.setState({ snapshot: null });
  useCallChipRecorderStore.setState({ snapshot: snapshotOf({}), receivedAt: NOW, model: null });
  ask({ call: SYNC });
});

describe('resumeTranscribeAfterModel', () => {
  it('starts by itself once the model is ready while the event is still on', async () => {
    await resume();

    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: true });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
    expect(useCallQuietStore.getState().quiet).toEqual({ eventId: SYNC.id, until: SYNC.end });
    expect(mocks.discard).not.toHaveBeenCalled();
  });

  it('asks for the first message without consent and holds nothing yet', async () => {
    callNoticeMemo.clear();
    mocks.start.mockResolvedValue(snapshotOf({ state: 'consenting', meetingKey: 'meeting-1' }));

    await resume();

    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: false });
    expect(useCallChipStore.getState().state.kind).toBe('countdown');
    expect(useCallQuietStore.getState().quiet).toBeNull();
  });

  it('starts nothing and takes the card away when the event is over', async () => {
    ask({ call: { ...SYNC, end: NOW - MINUTE } });

    await resume();

    expect(mocks.start).not.toHaveBeenCalled();
    expect(useCallChipTranscribeStore.getState()).toMatchObject({
      intent: { kind: 'none' },
      pendingStart: null,
    });
    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
  });

  it('starts a call with no event only while its app is still heard', async () => {
    ask({ call: HUDDLE });
    hear({ families: [{ ...SLACK, phase: 'gone', goneAtMs: NOW - MINUTE }] });

    await resume();

    expect(mocks.start).not.toHaveBeenCalled();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });

    ask({ call: HUDDLE });
    hear({ families: [SLACK] });

    await resume();

    expect(mocks.start).toHaveBeenCalledOnce();
  });

  it('starts nothing while another meeting is being recorded', async () => {
    useCallChipRecorderStore.setState({
      snapshot: snapshotOf({ state: 'recording', meetingKey: 'meeting-2' }),
    });

    await resume();

    expect(mocks.start).not.toHaveBeenCalled();
    expect(useCallChipTranscribeStore.getState()).toMatchObject({
      intent: { kind: 'none' },
      pendingStart: null,
    });
  });

  it('says why on the chip, with Retry for that call, and removes the empty row when the start fails', async () => {
    mocks.start.mockRejectedValue(new Error('capture unavailable'));

    await resume();

    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
    expect(useCallChipTranscribeStore.getState()).toMatchObject({
      intent: {
        kind: 'fault',
        title: "Couldn't start transcribing",
        reason: 'capture unavailable',
        retry: 'transcribe',
        call: SYNC,
      },
      pendingStart: null,
    });
  });
});
