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
  meetingRecorderCommands: { start: mocks.start, openSettings: mocks.openSettings },
}));
vi.mock('../../../shared/speechModel/transcribeCommands', () => ({
  transcribeCommands: { status: mocks.status, retry: mocks.retry, cancel: mocks.cancel },
}));
vi.mock('./ensureMeetingOfCall', () => ({ ensureMeetingOfCall: mocks.ensure }));
vi.mock('./reportChipError', () => ({ reportChipError: mocks.report }));
vi.mock('./openChipMeeting', () => ({ openChipMeeting: mocks.open }));
vi.mock('./discardEmptyAdHocMeeting', () => ({ discardEmptyAdHocMeeting: mocks.discard }));

import { useCallChipStore } from './callChipStore';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { runTranscribeAction } from './runTranscribeAction';

const CALL: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: 1_000,
  end: 2_000,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: 1_000 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const IN_CALL: ChipState = { kind: 'in-call', call: CALL, joinedAt: 1_000 };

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
  mocks.start.mockResolvedValue(undefined);
  mocks.retry.mockResolvedValue(undefined);
  mocks.cancel.mockResolvedValue(undefined);
  mocks.open.mockResolvedValue(undefined);
  mocks.discard.mockResolvedValue(undefined);
  useCallChipStore.setState({ state: IN_CALL });
  useCallChipTranscribeStore.setState({
    intent: { kind: 'none' },
    note: null,
    upcoming: [],
    live: [],
    adhocMeetingKeys: [],
  });
});

afterEach(() => {
  useCallChipStore.setState({ state: { kind: 'hidden' } });
});

describe('runTranscribeAction', () => {
  it('asks for the notice, without consent, once the model is ready', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    await run({ action: { kind: 'transcribe' } });
    expect(mocks.ensure).toHaveBeenCalledWith({ call: CALL, now: 5_000 });
    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: false });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('moves an accepted offer to the in-call view and tracks the row of a call with no event', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    const huddle: ChipCall = {
      ...CALL,
      id: 'adhoc:slack:1:1',
      title: 'Slack huddle, 14:05',
      link: null,
    };
    useCallChipStore.setState({
      state: { kind: 'offered', call: huddle, app: 'Slack', offeredAt: 1_000 },
    });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipStore.getState().state).toEqual({
      kind: 'in-call',
      call: huddle,
      joinedAt: 1_000,
      isOfferAnswered: true,
    });
    expect(useCallChipTranscribeStore.getState().adhocMeetingKeys).toEqual(['meeting-1']);
    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: false });
  });

  it('keeps the offer and tracks no row when the meeting row could not be made', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.ensure.mockResolvedValue({ isOk: false, error: new Error('db') });
    const offered: ChipState = { kind: 'offered', call: CALL, app: 'Slack', offeredAt: 1_000 };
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

  it('keeps no state and reports when the recorder refuses', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.start.mockRejectedValue(new Error('busy'));
    await run({ action: { kind: 'transcribe' } });
    expect(mocks.report).toHaveBeenCalledOnce();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('keeps the offer, removes the row and reports when the start of an offered call fails', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    mocks.start.mockRejectedValue(new Error('capture unavailable'));
    const huddle: ChipCall = { ...CALL, id: 'adhoc:slack:1:1', title: 'Slack huddle', link: null };
    const offered: ChipState = { kind: 'offered', call: huddle, app: 'Slack', offeredAt: 1_000 };
    useCallChipStore.setState({ state: offered });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipStore.getState().state).toBe(offered);
    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
    expect(mocks.report).toHaveBeenCalledOnce();
  });

  it('keeps the offer, drops the model intent and removes the row when the download cannot start', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'idle' }));
    mocks.retry.mockRejectedValue(new Error('offline'));
    const huddle: ChipCall = { ...CALL, id: 'adhoc:slack:1:1', title: 'Slack huddle', link: null };
    const offered: ChipState = { kind: 'offered', call: huddle, app: 'Slack', offeredAt: 1_000 };
    useCallChipStore.setState({ state: offered });

    await run({ action: { kind: 'transcribe' } });

    expect(useCallChipStore.getState().state).toBe(offered);
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
  });

  it('moves the offer to the in-call view only after the start went through', async () => {
    mocks.status.mockResolvedValue(modelOf({ state: 'ready' }));
    const seen: string[] = [];
    mocks.start.mockImplementation(async () => {
      seen.push(useCallChipStore.getState().state.kind);
    });
    useCallChipStore.setState({
      state: { kind: 'offered', call: CALL, app: 'Chrome', offeredAt: 1_000 },
    });

    await run({ action: { kind: 'transcribe' } });

    expect(seen).toEqual(['offered']);
    expect(useCallChipStore.getState().state.kind).toBe('in-call');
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
      isLeft: false,
    });
    await run({ action: { kind: 'close-saved' } });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('says I stopped for a call I left only when the end was automatic', async () => {
    const left = snapshotOf({ state: 'paused', pauseCause: 'left' });
    await run({
      action: { kind: 'recorder', op: 'stop', meetingKey: 'meeting-1', isAuto: true },
      snapshot: left,
    });
    expect(useCallChipTranscribeStore.getState().intent).toMatchObject({
      kind: 'saved',
      isLeft: true,
    });
    await run({ action: { kind: 'close-saved' } });
    await run({
      action: { kind: 'recorder', op: 'stop', meetingKey: 'meeting-1' },
      snapshot: left,
    });
    expect(useCallChipTranscribeStore.getState().intent).toMatchObject({
      kind: 'saved',
      isLeft: false,
    });
  });

  it('says nothing special for an automatic end of a call I never left', async () => {
    await run({
      action: { kind: 'recorder', op: 'stop', meetingKey: 'meeting-1', isAuto: true },
      snapshot: snapshotOf({ pauseCause: null }),
    });
    expect(useCallChipTranscribeStore.getState().intent).toMatchObject({ isLeft: false });
  });

  it('clears the rejoin note when the transcript is saved', async () => {
    useCallChipTranscribeStore.setState({ note: { kind: 'rejoined', until: 99_000 } });
    await run({
      action: { kind: 'recorder', op: 'stop', meetingKey: 'meeting-1' },
      snapshot: snapshotOf({}),
    });
    expect(useCallChipTranscribeStore.getState().note).toBeNull();
  });

  it('leaves the left, back and keep going actions to Rust and opens nothing', async () => {
    await run({ action: { kind: 'left-call', meetingKey: 'meeting-1', canEnd: true } });
    await run({ action: { kind: 'back-in-call', meetingKey: 'meeting-1' } });
    await run({ action: { kind: 'keep-going', meetingKey: 'meeting-1' } });
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('leaves Mute mic and Resume me to Rust, with no saved view and nothing discarded', async () => {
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
      intent: { kind: 'saved', meetingKey: 'meeting-1', title: 'x', minutes: 3, isLeft: false },
    });
    await run({ action: { kind: 'close-saved' } });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('opens the meeting page and the settings pane the chip named', async () => {
    await run({ action: { kind: 'open-meeting', meetingKey: 'meeting-1' } });
    expect(mocks.open).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
    await run({ action: { kind: 'open-settings', pane: 'screenRecording' } });
    expect(mocks.openSettings).toHaveBeenCalledWith({ pane: 'screenRecording' });
  });
});
