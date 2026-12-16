import { describe, expect, it } from 'vitest';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { callNoticeOf } from '../../meetings/copy/callNoticeOf';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import type { TranscribeIntent } from './callChipTranscribeStore';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';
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
};

const viewOf = ({ snapshot = null, model = null, intent = NONE }: ViewParams) =>
  transcribeViewOf({
    snapshot,
    receivedAt: 5_000,
    title: 'Harborline weekly sync',
    model,
    intent,
    providerLabel: 'Claude',
    callEnd: null,
    note: null,
    canReturn: true,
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

  it('asks to tell the others while the recorder waits for the notice, with the copy deck line', () => {
    expect(viewOf({ snapshot: snapshotOf({ state: 'consenting' }) })).toEqual({
      kind: 'notice',
      title: 'Harborline weekly sync',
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
    });
  });

  it('carries the pause cause, the kept time and the note, and drops the paused line when I left', () => {
    const note = { kind: 'rejoined' as const, until: 9_000 };
    const mine = transcribeViewOf({
      snapshot: snapshotOf({ state: 'paused', pauseCause: 'me', keepGoingUntil: 7_000 }),
      receivedAt: 5_000,
      title: 'Harborline weekly sync',
      model: null,
      intent: NONE,
      providerLabel: 'Claude',
      callEnd: null,
      note,
      canReturn: true,
    });
    expect(mine).toMatchObject({
      pauseCause: 'me',
      keepGoingUntil: 7_000,
      note,
      line: TRANSCRIBE_CHIP_COPY.pausedLine,
    });
    const left = viewOf({ snapshot: snapshotOf({ state: 'paused', pauseCause: 'left' }) });
    expect(left).toMatchObject({ phase: 'paused', pauseCause: 'left', line: null });
  });

  it('keeps the mic line for a paused mic on every phase that still holds a recording', () => {
    const lineOf = (overrides: Partial<MeetingRecorderSnapshot>) =>
      viewOf({ snapshot: snapshotOf({ isMicPaused: true, ...overrides }) });
    expect(lineOf({})).toMatchObject({
      micLine: "I'm not writing your mic. I'm still transcribing the call.",
    });
    expect(lineOf({ hasHeardCall: false })).toMatchObject({ phase: 'waiting' });
    expect(lineOf({ system: 'denied' })).toMatchObject({
      phase: 'mic-only',
      micLine: "I'm not writing anything. Your mic is paused and I can't hear the call.",
    });
    expect(lineOf({ mic: 'unavailable' })).toMatchObject({
      phase: 'call-only',
      micLine: "I'm not writing your mic. I'm still transcribing the call.",
    });
    expect(lineOf({ state: 'paused' })).toMatchObject({
      phase: 'paused',
      micLine: "I'm keeping your mic off. It stays off when I start again.",
    });
    expect(lineOf({ state: 'stopping' })).toMatchObject({ phase: 'writing', micLine: null });
    expect(lineOf({ state: 'failed' })).toMatchObject({ phase: 'failed', micLine: null });
    expect(viewOf({ snapshot: snapshotOf({ system: 'denied' }) })).toMatchObject({
      micLine: null,
    });
  });

  it('drops the end clock once Stop was pressed, so the end question is not asked twice', () => {
    const callEnd = { reason: 'over' as const, hintAt: 1_000, warnAt: 9_000, stopAt: 10_000 };
    const withEnd = (snapshot: MeetingRecorderSnapshot) =>
      transcribeViewOf({
        snapshot,
        receivedAt: 5_000,
        title: 'Harborline weekly sync',
        model: null,
        intent: NONE,
        providerLabel: 'Claude',
        callEnd,
        note: null,
        canReturn: true,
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

  it('says what macOS needs when one channel is silent, from the recorder notice when it has one', () => {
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
    ).toMatchObject({ phase: 'call-only', line: 'Microphone is off.', pane: 'microphone' });
  });

  it('shows the reason a capture could not start', () => {
    expect(
      viewOf({
        snapshot: snapshotOf({
          state: 'failed',
          failure: { kind: 'device-lost', message: 'The microphone went away.', pane: null },
        }),
      }),
    ).toMatchObject({ phase: 'failed', line: 'The microphone went away.' });
  });

  it('shows the download with its percent until the model is ready', () => {
    const intent: TranscribeIntent = {
      kind: 'model',
      meetingKey: 'harborline-sync',
      title: 'Harborline weekly sync',
    };
    expect(viewOf({ intent, model: modelOf({}) })).toMatchObject({
      kind: 'model',
      percent: 37,
      action: 'cancel',
      actionLabel: 'Cancel download',
    });
    expect(viewOf({ intent, model: modelOf({ state: 'verifying' }) })).toMatchObject({
      kind: 'model',
      percent: null,
      action: null,
    });
    expect(
      viewOf({ intent, model: modelOf({ state: 'failed', failure: 'network' }) }),
    ).toMatchObject({ kind: 'model', action: 'retry' });
    expect(viewOf({ intent, model: modelOf({ state: 'ready' }) })).toBeNull();
  });

  it('keeps the saved view after a stop until it is closed, and a live capture wins over it', () => {
    const intent: TranscribeIntent = {
      kind: 'saved',
      meetingKey: 'harborline-sync',
      title: 'Harborline weekly sync',
      minutes: 41,
      isLeft: false,
    };
    expect(viewOf({ intent })).toEqual({
      kind: 'saved',
      title: 'Harborline weekly sync',
      meetingKey: 'harborline-sync',
      minutes: 41,
      isLeft: false,
    });
    expect(viewOf({ intent, snapshot: snapshotOf({}) })).toMatchObject({ kind: 'transcribing' });
  });
});
