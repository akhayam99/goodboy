import { describe, expect, it } from 'vitest';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { callNoticeOf } from '../../meetings/copy/callNoticeOf';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import type { TranscribeIntent } from './callChipTranscribeStore';
import { transcribePhaseOf } from './transcribePhaseOf';
import { transcribeViewOf } from './transcribeViewOf';

const NONE: TranscribeIntent = { kind: 'none' };

const snapshotOf = (overrides: Partial<MeetingRecorderSnapshot>): MeetingRecorderSnapshot => ({
  state: 'recording',
  revision: 3,
  meetingKey: 'harborline-sync',
  elapsedMs: 724_000,
  mic: 'capturing',
  system: 'capturing',
  failure: null,
  notice: null,
  hasHeardCall: true,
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

const modelOf = (overrides: Partial<ModelStatus>): ModelStatus => ({
  revision: 1,
  state: 'downloading',
  model: 'whisper-large-v3-turbo',
  sizeBytes: 574_000_000,
  doneBytes: 218_000_000,
  failure: null,
  message: null,
  ...overrides,
});

type ViewParams = {
  readonly snapshot?: MeetingRecorderSnapshot | null;
  readonly model?: ModelStatus | null;
  readonly intent?: TranscribeIntent;
  readonly canRetryStart?: boolean;
};

const viewOf = ({
  snapshot = null,
  model = null,
  intent = NONE,
  canRetryStart = true,
}: ViewParams) =>
  transcribeViewOf({
    snapshot,
    receivedAt: 5_000,
    model,
    intent,
    providerLabel: 'Claude',
    callEnd: null,
    heardAtMs: 0,
    canRetryStart,
  });

describe('transcribePhaseOf', () => {
  it('reads the phase from the recorder and the two channels', () => {
    expect(transcribePhaseOf({ snapshot: snapshotOf({ hasHeardCall: false }) })).toBe('waiting');
    expect(transcribePhaseOf({ snapshot: snapshotOf({}) })).toBe('live');
    expect(transcribePhaseOf({ snapshot: snapshotOf({ system: 'denied' }) })).toBe('mic-only');
    expect(transcribePhaseOf({ snapshot: snapshotOf({ mic: 'unavailable' }) })).toBe('call-only');
    expect(transcribePhaseOf({ snapshot: snapshotOf({ state: 'paused' }) })).toBe('paused');
    expect(transcribePhaseOf({ snapshot: snapshotOf({ state: 'stopping' }) })).toBe('writing');
    expect(transcribePhaseOf({ snapshot: snapshotOf({ state: 'failed' }) })).toBe('failed');
  });

  it('has no phase while nothing is captured', () => {
    expect(transcribePhaseOf({ snapshot: snapshotOf({ state: 'idle' }) })).toBeNull();
    expect(transcribePhaseOf({ snapshot: snapshotOf({ state: 'consenting' }) })).toBeNull();
  });
});

describe('transcribeViewOf', () => {
  it('shows nothing when nothing is happening', () => {
    expect(viewOf({})).toBeNull();
    expect(viewOf({ snapshot: snapshotOf({ state: 'idle', meetingKey: null }) })).toBeNull();
  });

  it('shows the message while the recorder waits for the first start, with the copy deck text', () => {
    expect(viewOf({ snapshot: snapshotOf({ state: 'consenting' }) })).toEqual({
      kind: 'notice',
      meetingKey: 'harborline-sync',
      noticeText: callNoticeOf({ providerLabel: 'Claude' }),
    });
  });

  it('rebuilds the live view from the recorder alone, so a reloaded window still shows a recording', () => {
    const view = viewOf({ snapshot: snapshotOf({}), intent: NONE });
    expect(view).toMatchObject({
      kind: 'transcribing',
      phase: 'live',
      meetingKey: 'harborline-sync',
      elapsedMs: 724_000,
      runningSince: 5_000,
      noticeText: callNoticeOf({ providerLabel: 'Claude' }),
    });
  });

  it('carries the pause cause, so a pause of mine and a call I left read differently', () => {
    const mine = viewOf({ snapshot: snapshotOf({ state: 'paused', pauseCause: 'me' }) });
    expect(mine).toMatchObject({ phase: 'paused', pauseCause: 'me' });
    const left = viewOf({ snapshot: snapshotOf({ state: 'paused', pauseCause: 'left' }) });
    expect(left).toMatchObject({ phase: 'paused', pauseCause: 'left' });
  });

  it('reads the mic mute from the recorder snapshot, also while the transcript is paused', () => {
    expect(viewOf({ snapshot: snapshotOf({ isMicPaused: true }) })).toMatchObject({
      isMicPaused: true,
    });
    expect(viewOf({ snapshot: snapshotOf({}) })).toMatchObject({ isMicPaused: false });
    expect(viewOf({ snapshot: snapshotOf({ state: 'paused', isMicPaused: true }) })).toMatchObject({
      phase: 'paused',
      isMicPaused: true,
    });
  });

  it('drops the end clock once Stop was pressed, so the end question is not asked twice', () => {
    const callEnd = { reason: 'over' as const, warnAt: 9_000, stopAt: 10_000 };
    const withEnd = (snapshot: MeetingRecorderSnapshot) =>
      transcribeViewOf({
        snapshot,
        receivedAt: 5_000,
        model: null,
        intent: NONE,
        providerLabel: 'Claude',
        heardAtMs: 0,
        canRetryStart: true,
        callEnd,
      });
    expect(withEnd(snapshotOf({}))).toMatchObject({ phase: 'live', callEnd });
    expect(withEnd(snapshotOf({ state: 'stopping' }))).toMatchObject({
      phase: 'writing',
      callEnd: null,
    });
  });

  it('stops the clock while paused and while the text is written', () => {
    expect(viewOf({ snapshot: snapshotOf({ state: 'paused' }) })).toMatchObject({
      phase: 'paused',
      runningSince: null,
    });
    expect(viewOf({ snapshot: snapshotOf({ state: 'stopping' }) })).toMatchObject({
      phase: 'writing',
      runningSince: null,
    });
  });

  it('names the macOS pane when one channel is silent, from the recorder notice when it has one', () => {
    expect(viewOf({ snapshot: snapshotOf({ system: 'denied' }) })).toMatchObject({
      phase: 'mic-only',
      pane: 'screenRecording',
    });
    expect(
      viewOf({
        snapshot: snapshotOf({
          mic: 'denied',
          notice: { kind: 'permission-denied', message: 'Microphone is off.', pane: 'microphone' },
        }),
      }),
    ).toMatchObject({ phase: 'call-only', pane: 'microphone' });
  });

  it('shows the reason a capture could not start', () => {
    expect(
      viewOf({
        snapshot: snapshotOf({
          state: 'failed',
          failure: { kind: 'device-lost', message: 'The microphone went away.', pane: null },
        }),
      }),
    ).toMatchObject({ phase: 'failed', reason: 'The microphone went away.' });
  });

  it('shows the download with its percent until the model is ready', () => {
    const intent: TranscribeIntent = {
      kind: 'model',
      meetingKey: 'harborline-sync',
      title: 'Harborline weekly sync',
    };
    expect(viewOf({ intent, model: modelOf({}) })).toEqual({ kind: 'model', percent: 37 });
    expect(viewOf({ intent, model: modelOf({ state: 'verifying' }) })).toEqual({
      kind: 'model',
      percent: null,
    });
    expect(viewOf({ intent, model: modelOf({ state: 'ready' }) })).toBeNull();
  });

  it('turns a failed download into the same failure card, with its own retry', () => {
    const intent: TranscribeIntent = {
      kind: 'model',
      meetingKey: 'harborline-sync',
      title: 'Harborline weekly sync',
    };
    expect(
      viewOf({ intent, model: modelOf({ state: 'failed', failure: 'network' }) }),
    ).toMatchObject({
      kind: 'fault',
      title: "Couldn't start transcribing",
      retry: 'model-retry',
    });
  });

  it('shows a failure that started on the chip over everything else', () => {
    const intent: TranscribeIntent = {
      kind: 'fault',
      title: "Couldn't do that",
      reason: 'ledger-core is locked',
      retry: null,
      call: null,
    };
    expect(viewOf({ intent, snapshot: snapshotOf({}) })).toEqual({
      kind: 'fault',
      title: "Couldn't do that",
      reason: 'ledger-core is locked',
      retry: null,
    });
  });

  it('offers Retry on a failed start only while that call is still on', () => {
    const intent: TranscribeIntent = {
      kind: 'fault',
      title: "Couldn't start transcribing",
      reason: 'capture unavailable',
      retry: 'transcribe',
      call: null,
    };

    expect(viewOf({ intent })).toMatchObject({ kind: 'fault', retry: 'transcribe' });
    expect(viewOf({ intent, canRetryStart: false })).toMatchObject({ kind: 'fault', retry: null });
    expect(viewOf({ intent: { ...intent, retry: 'join' }, canRetryStart: false })).toMatchObject({
      retry: 'join',
    });
  });

  it('keeps the saved view after a stop until it is closed, and a live capture wins over it', () => {
    const intent: TranscribeIntent = {
      kind: 'saved',
      meetingKey: 'harborline-sync',
      title: 'Harborline weekly sync',
      minutes: 41,
      savedAt: 9_000,
    };
    expect(viewOf({ intent })).toEqual({
      kind: 'saved',
      title: 'Harborline weekly sync',
      meetingKey: 'harborline-sync',
      minutes: 41,
    });
    expect(viewOf({ intent, snapshot: snapshotOf({}) })).toMatchObject({ kind: 'transcribing' });
  });
});
