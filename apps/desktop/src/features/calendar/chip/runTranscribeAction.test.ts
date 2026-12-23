// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import type { ChipCall, ChipState } from './callChipTypes';

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  openSettings: vi.fn(),
  status: vi.fn(),
  retry: vi.fn(),
  cancel: vi.fn(),
  ensure: vi.fn(),
  report: vi.fn(),
  open: vi.fn(),
  discard: vi.fn(),
}));

vi.mock('../../meeting-recorder/meetingRecorderCommands', () => ({
  meetingRecorderCommands: {
    start: mocks.start,
    openSettings: mocks.openSettings,
  },
}));
vi.mock('../../../shared/speechModel/transcribeCommands', () => ({
  transcribeCommands: { status: mocks.status, retry: mocks.retry, cancel: mocks.cancel },
}));
vi.mock('./ensureMeetingOfCall', () => ({ ensureMeetingOfCall: mocks.ensure }));
vi.mock('./reportChipError', () => ({ reportChipError: mocks.report }));
vi.mock('./openChipMeeting', () => ({ openChipMeeting: mocks.open }));
vi.mock('./discardEmptyAdHocMeeting', () => ({ discardEmptyAdHocMeeting: mocks.discard }));

import { useCallQuietStore } from '../../notifications/away/callQuietStore';
import { useCallChipRecorderStore } from './callChipRecorderStore';
import { useCallChipStore } from './callChipStore';
import { callNoticeMemo } from '../../meeting-recorder/callNoticeMemo';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { useCallOfferStore } from './callOfferStore';
import { runTranscribeAction } from './runTranscribeAction';
import { settlePendingStart } from './settlePendingStart';

const CALL: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: 1_000,
  end: 9_000,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: 1_000 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const COUNTDOWN: ChipState = { kind: 'countdown', call: CALL };

const HUDDLE: ChipCall = {
  ...CALL,
  id: 'adhoc:slack:1:1',
  title: 'Slack huddle, 14:05',
  key: { sourceId: null, eventUid: 'adhoc:slack:1:1', occurrenceDate: 1_000 },
  link: null,
};

const modelOf = (overrides: Partial<ModelStatus>): ModelStatus => ({
  revision: 1,
  state: 'ready',
  model: 'whisper-large-v3-turbo',
  sizeBytes: 574_000_000,
  doneBytes: 0,
  failure: null,
  message: null,
  ...overrides,
});

const snapshotOf = (overrides: Partial<MeetingRecorderSnapshot>): MeetingRecorderSnapshot => ({
  state: 'stopping',
  revision: 9,
  meetingKey: 'meeting-1',
  elapsedMs: 41 * 60_000 + 20_000,
  mic: 'off',
  system: 'off',
  failure: null,
  notice: null,
  hasHeardCall: true,
  engine: 'ready',
  segmentCount: 12,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
  ...overrides,
});

type StartParams = {
  readonly hasConsent: boolean;
};

type RunParams = {
  readonly action: Parameters<typeof runTranscribeAction>[0]['action'];
  readonly snapshot?: MeetingRecorderSnapshot | null;
};

const run = ({ action, snapshot = null }: RunParams): Promise<void> =>
  runTranscribeAction({ action, snapshot, title: 'Harborline weekly sync', now: 5_000 });

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    mock.mockReset();
  }
  mocks.ensure.mockResolvedValue({ isOk: true, value: { id: 'meeting-1' } });
  mocks.start.mockImplementation(async ({ hasConsent }: StartParams) =>
    snapshotOf({ state: hasConsent ? 'recording' : 'consenting' }),
  );
  useCallChipRecorderStore.setState({
    snapshot: snapshotOf({ state: 'idle', meetingKey: null }),
  });
  mocks.retry.mockResolvedValue(undefined);
  mocks.cancel.mockResolvedValue(undefined);
  mocks.open.mockResolvedValue(undefined);
  mocks.discard.mockResolvedValue(undefined);
  callNoticeMemo.clear();
  useCallOfferStore.setState({ handled: [], answered: [], active: null, silencedUntil: 0 });
  useCallChipStore.setState({ state: COUNTDOWN });
  useCallQuietStore.setState({ quiet: null, held: [] });
  useCallChipTranscribeStore.setState({
    intent: { kind: 'none' },
    upcoming: [],
    live: [],
    adhocMeetingKeys: [],
    pendingStart: null,
    isStartAsked: false,
  });
});

afterEach(() => {
  useCallChipStore.setState({ state: { kind: 'hidden' } });
});

describe('runTranscribeAction', () => {
  it('asks for the message, without consent, the first time I transcribe', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    await run({ action: { kind: 'transcribe' } });
    expect(mocks.ensure).toHaveBeenCalledWith({ call: CALL, now: 5_000 });
    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: false });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('remembers the message was shown once I start from it, and only then', async () => {
    await run({ action: { kind: 'recorder', op: 'pause', meetingKey: 'meeting-1' } });
    expect(callNoticeMemo.read()).toBe(false);

    await run({ action: { kind: 'recorder', op: 'start', meetingKey: 'meeting-1' } });

    expect(callNoticeMemo.read()).toBe(true);
  });

  it('starts in one press from the second transcript on', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    await run({ action: { kind: 'recorder', op: 'start', meetingKey: 'meeting-1' } });

    await run({ action: { kind: 'transcribe' } });

    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: true });
  });

  it('hides an accepted offer for the rest of the call and tracks the row of a call with no event', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    callNoticeMemo.write(true);
    const huddle = HUDDLE;
    useCallChipStore.setState({
      state: {
        kind: 'offered',
        call: huddle,
        app: 'Slack',
        offeredAt: 1_000,
        isJoined: false,
        reminder: null,
      },
    });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
    expect(useCallOfferStore.getState().answered).toEqual([huddle.id]);
    expect(useCallChipTranscribeStore.getState().adhocMeetingKeys).toEqual(['meeting-1']);
    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: true });
  });

  it('keeps the offer and tracks no row when the meeting row could not be made', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.ensure.mockResolvedValue({ isOk: false, error: new Error('db') });
    const offered: ChipState = {
      kind: 'offered',
      call: CALL,
      app: 'Slack',
      offeredAt: 1_000,
      isJoined: false,
      reminder: null,
    };
    useCallChipStore.setState({ state: offered });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipStore.getState().state).toBe(offered);
    expect(useCallChipTranscribeStore.getState().adhocMeetingKeys).toEqual([]);
  });

  it('tracks no row for a call that has an event', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipTranscribeStore.getState().adhocMeetingKeys).toEqual([]);
  });

  it('takes an event with no call link for an event: no row to clean up, notifications held to its end', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    callNoticeMemo.write(true);
    const plain: ChipCall = { ...CALL, link: null };
    useCallChipStore.setState({ state: { kind: 'countdown', call: plain } });

    await run({ action: { kind: 'transcribe' } });

    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: true });
    expect(useCallChipTranscribeStore.getState().adhocMeetingKeys).toEqual([]);
    expect(useCallQuietStore.getState().quiet).toEqual({ eventId: plain.id, until: plain.end });
  });

  it('shows the download and starts it when the model is missing', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'idle' }));
    await run({ action: { kind: 'transcribe' } });
    expect(mocks.start).not.toHaveBeenCalled();
    expect(mocks.retry).toHaveBeenCalledOnce();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({
      kind: 'model',
      meetingKey: 'meeting-1',
      title: 'Harborline weekly sync',
    });
  });

  it('does not start a second download while one runs', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'downloading' }));
    await run({ action: { kind: 'transcribe' } });
    expect(mocks.retry).not.toHaveBeenCalled();
    expect(useCallChipTranscribeStore.getState().intent.kind).toBe('model');
  });

  it('says so and stores nothing when the model is not offered here', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'not-offered' }));
    await run({ action: { kind: 'transcribe' } });
    expect(mocks.report).toHaveBeenCalledOnce();
    expect(mocks.ensure).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it('writes no meeting and asks nothing when the meeting row could not be made', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.ensure.mockResolvedValue({ isOk: false, error: new Error('db') });
    await run({ action: { kind: 'transcribe' } });
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it('says why on the chip, with a retry, when the recorder refuses', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.start.mockRejectedValue(new Error('busy'));
    await run({ action: { kind: 'transcribe' } });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({
      kind: 'fault',
      title: "Couldn't start transcribing",
      reason: 'busy',
      retry: 'transcribe',
      call: CALL,
    });
    expect(useCallChipStore.getState().state).toBe(COUNTDOWN);
  });

  it('starts again from the failure card, a second start while none runs', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.start.mockRejectedValueOnce(new Error('busy'));
    callNoticeMemo.write(true);
    await run({ action: { kind: 'transcribe' } });

    await run({ action: { kind: 'transcribe' } });

    expect(mocks.start).toHaveBeenCalledTimes(2);
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
  });

  it('starts the call of the failure card again after the chip moved on, with its meeting made again', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    callNoticeMemo.write(true);
    const next: ChipCall = { ...CALL, id: 'northwind-standup', title: 'Northwind standup' };
    useCallChipStore.setState({ state: { kind: 'countdown', call: next } });
    useCallChipTranscribeStore.setState({
      intent: {
        kind: 'fault',
        title: "Couldn't start transcribing",
        reason: 'capture unavailable',
        retry: 'transcribe',
        call: CALL,
      },
    });

    await run({ action: { kind: 'transcribe' } });

    expect(mocks.ensure).toHaveBeenCalledWith({ call: CALL, now: 5_000 });
    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: true });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(useCallChipStore.getState().state).toEqual({ kind: 'countdown', call: next });
    expect(useCallOfferStore.getState().answered).toEqual([CALL.id]);
    expect(useCallQuietStore.getState().quiet).toEqual({ eventId: CALL.id, until: CALL.end });
  });

  it('starts nothing from the failure card of a call that is over', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    useCallChipTranscribeStore.setState({
      intent: {
        kind: 'fault',
        title: "Couldn't start transcribing",
        reason: 'capture unavailable',
        retry: 'transcribe',
        call: { ...CALL, end: 4_000 },
      },
    });

    await run({ action: { kind: 'transcribe' } });

    expect(mocks.ensure).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it('says why on the chip, with no retry, when another action fails', async () => {
    mocks.open.mockRejectedValue(new Error('ledger-core is locked'));
    await run({ action: { kind: 'open-meeting', meetingKey: 'meeting-1' } });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({
      kind: 'fault',
      title: "Couldn't do that",
      reason: 'ledger-core is locked',
      retry: null,
      call: null,
    });
  });

  it('keeps the offer, removes the row and says why when the start of an offered call fails', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.start.mockRejectedValue(new Error('capture unavailable'));
    const huddle = HUDDLE;
    const offered: ChipState = {
      kind: 'offered',
      call: huddle,
      app: 'Slack',
      offeredAt: 1_000,
      isJoined: false,
      reminder: null,
    };
    useCallChipStore.setState({ state: offered });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipStore.getState().state).toBe(offered);
    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
    expect(useCallChipTranscribeStore.getState().intent.kind).toBe('fault');
  });

  it('keeps the offer, swaps the download for the failure and removes the row when the download cannot start', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'idle' }));
    mocks.retry.mockRejectedValue(new Error('offline'));
    const huddle = HUDDLE;
    const offered: ChipState = {
      kind: 'offered',
      call: huddle,
      app: 'Slack',
      offeredAt: 1_000,
      isJoined: false,
      reminder: null,
    };
    useCallChipStore.setState({ state: offered });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipStore.getState().state).toBe(offered);
    expect(useCallChipTranscribeStore.getState().intent.kind).toBe('fault');
    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
  });

  it('hides the offer only after the start went through', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    const seen: string[] = [];
    callNoticeMemo.write(true);
    mocks.start.mockImplementation(async () => {
      seen.push(useCallChipStore.getState().state.kind);
      return snapshotOf({ state: 'recording' });
    });
    useCallChipStore.setState({
      state: {
        kind: 'offered',
        call: CALL,
        app: 'Chrome',
        offeredAt: 1_000,
        isJoined: false,
        reminder: null,
      },
    });

    await run({ action: { kind: 'transcribe' } });

    expect(seen).toEqual(['offered']);
    expect(useCallChipStore.getState().state.kind).toBe('hidden');
  });

  it('starts once when Transcribe call is pressed twice in a row', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    callNoticeMemo.write(true);
    let release: () => void = () => undefined;
    mocks.start.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return snapshotOf({ state: 'recording' });
    });
    mocks.start.mockRejectedValue(new Error('cannot start while recording'));

    const first = run({ action: { kind: 'transcribe' } });
    const second = run({ action: { kind: 'transcribe' } });
    await second;
    await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledOnce());
    release();
    await first;

    expect(mocks.start).toHaveBeenCalledOnce();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
  });

  it('shows no failure and keeps the row when the recorder refuses a meeting it already records', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    callNoticeMemo.write(true);
    mocks.start.mockRejectedValue(new Error('cannot start while recording'));
    useCallChipRecorderStore.setState({
      snapshot: snapshotOf({ state: 'recording', meetingKey: 'meeting-1' }),
    });
    const huddle = HUDDLE;
    useCallChipStore.setState({
      state: {
        kind: 'offered',
        call: huddle,
        app: 'Slack',
        offeredAt: 1_000,
        isJoined: false,
        reminder: null,
      },
    });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(mocks.discard).not.toHaveBeenCalled();
  });

  it('says why when the recorder refuses because another meeting is recorded', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.start.mockRejectedValue(new Error('cannot start while recording'));
    useCallChipRecorderStore.setState({
      snapshot: snapshotOf({ state: 'recording', meetingKey: 'meeting-2' }),
    });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipTranscribeStore.getState().intent).toEqual({
      kind: 'fault',
      title: "Couldn't start transcribing",
      reason: 'cannot start while recording',
      retry: 'transcribe',
      call: CALL,
    });
    expect(useCallChipTranscribeStore.getState().pendingStart).toBeNull();
  });

  it('keeps the offer, the answer and the notifications as they were while the first message waits', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    const offered: ChipState = {
      kind: 'offered',
      call: CALL,
      app: 'Chrome',
      offeredAt: 1_000,
      isJoined: false,
      reminder: null,
    };
    useCallChipStore.setState({ state: offered });

    await run({ action: { kind: 'transcribe' } });

    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: false });
    expect(useCallChipStore.getState().state).toBe(offered);
    expect(useCallOfferStore.getState().answered).toEqual([]);
    expect(useCallQuietStore.getState().quiet).toBeNull();
  });

  it('leaves nothing behind when the first message is closed with the x', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    const offered: ChipState = {
      kind: 'offered',
      call: CALL,
      app: 'Chrome',
      offeredAt: 1_000,
      isJoined: false,
      reminder: null,
    };
    useCallChipStore.setState({ state: offered });
    await run({ action: { kind: 'transcribe' } });

    await run({ action: { kind: 'recorder', op: 'stop', meetingKey: 'meeting-1' } });
    settlePendingStart({ snapshot: snapshotOf({ state: 'recording' }), now: 6_000 });

    expect(useCallChipTranscribeStore.getState().pendingStart).toBeNull();
    expect(useCallChipStore.getState().state).toBe(offered);
    expect(useCallOfferStore.getState().answered).toEqual([]);
    expect(useCallQuietStore.getState().quiet).toBeNull();
    expect(callNoticeMemo.read()).toBe(false);
  });

  it('hides the offer and holds notifications once the recorder runs after Start transcribing', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    useCallChipStore.setState({
      state: {
        kind: 'offered',
        call: CALL,
        app: 'Chrome',
        offeredAt: 1_000,
        isJoined: false,
        reminder: null,
      },
    });
    await run({ action: { kind: 'transcribe' } });

    settlePendingStart({ snapshot: snapshotOf({ state: 'consenting' }), now: 6_000 });
    expect(useCallChipStore.getState().state.kind).toBe('offered');

    settlePendingStart({ snapshot: snapshotOf({ state: 'recording' }), now: 7_000 });

    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
    expect(useCallOfferStore.getState().answered).toEqual([CALL.id]);
    expect(useCallQuietStore.getState().quiet).toEqual({ eventId: CALL.id, until: CALL.end });
    expect(useCallChipTranscribeStore.getState().pendingStart).toBeNull();
  });

  it('removes the empty row of a call with no event when the model download is cancelled', async () => {
    useCallChipTranscribeStore.setState({
      intent: { kind: 'model', meetingKey: 'meeting-1', title: 'Slack huddle' },
    });

    await run({ action: { kind: 'model-cancel' } });

    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
  });

  it('removes no row on a cancel that holds no model intent', async () => {
    await run({ action: { kind: 'model-cancel' } });

    expect(mocks.discard).not.toHaveBeenCalled();
  });

  it('retries the download on the model Retry button and drops the intent on Cancel', async () => {
    await run({ action: { kind: 'model-retry' } });
    expect(mocks.retry).toHaveBeenCalledOnce();
    useCallChipTranscribeStore.setState({
      intent: { kind: 'model', meetingKey: 'meeting-1', title: 'Harborline weekly sync' },
    });
    await run({ action: { kind: 'model-cancel' } });
    expect(mocks.cancel).toHaveBeenCalledOnce();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('keeps the saved view after a Stop with the minutes captured, and closes it on Close', async () => {
    await run({
      action: { kind: 'recorder', op: 'stop', meetingKey: 'meeting-1' },
      snapshot: snapshotOf({}),
    });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({
      kind: 'saved',
      meetingKey: 'meeting-1',
      title: 'Harborline weekly sync',
      minutes: 41,
      savedAt: 5_000,
    });
    await run({ action: { kind: 'close-card' } });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('leaves the left, back and keep going actions to Rust and opens nothing', async () => {
    await run({ action: { kind: 'left-call', meetingKey: 'meeting-1', canEnd: true } });
    await run({ action: { kind: 'back-in-call', meetingKey: 'meeting-1' } });
    await run({ action: { kind: 'keep-going', meetingKey: 'meeting-1' } });
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('leaves the mic pause of the meeting page to Rust, with no saved view and nothing discarded', async () => {
    await run({
      action: { kind: 'recorder', op: 'pause-me', meetingKey: 'meeting-1' },
      snapshot: snapshotOf({}),
    });
    await run({
      action: { kind: 'recorder', op: 'resume-me', meetingKey: 'meeting-1' },
      snapshot: snapshotOf({}),
    });
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('shows no saved view for another meeting, for a pause, or after Close', async () => {
    await run({
      action: { kind: 'recorder', op: 'stop', meetingKey: 'meeting-2' },
      snapshot: snapshotOf({}),
    });
    await run({
      action: { kind: 'recorder', op: 'pause', meetingKey: 'meeting-1' },
      snapshot: snapshotOf({}),
    });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    useCallChipTranscribeStore.setState({
      intent: { kind: 'saved', meetingKey: 'meeting-1', title: 'x', minutes: 3, savedAt: 1 },
    });
    await run({ action: { kind: 'close-card' } });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('opens the meeting page and the settings pane the chip named', async () => {
    await run({ action: { kind: 'open-meeting', meetingKey: 'meeting-1' } });
    expect(mocks.open).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
    await run({ action: { kind: 'open-settings', pane: 'screenRecording' } });
    expect(mocks.openSettings).toHaveBeenCalledWith({ pane: 'screenRecording' });
  });
});
