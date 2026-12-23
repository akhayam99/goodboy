import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { callNoticeMemo } from '../../meeting-recorder/callNoticeMemo';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { transcribeCommands } from '../../../shared/speechModel/transcribeCommands';
import { abandonTranscribeStart } from './abandonTranscribeStart';
import type { TranscribeAction } from './callChipTranscribeTypes';
import { useCallChipRecorderStore } from './callChipRecorderStore';
import { useCallChipStore } from './callChipStore';
import { closeAdHocMeetingEnd } from './closeAdHocMeetingEnd';
import { discardEmptyAdHocMeeting } from './discardEmptyAdHocMeeting';
import { dropPendingStart } from './dropPendingStart';
import { useCallChipTranscribeStore, type TranscribeIntent } from './callChipTranscribeStore';
import type { ChipCall } from './callChipTypes';
import { useCallPresenceStore } from './callPresenceStore';
import { ensureMeetingOfCall } from './ensureMeetingOfCall';
import { isAdHocMeetingOf } from './isAdHocMeetingOf';
import { isCallStillOn } from './isCallStillOn';
import { openChipMeeting } from './openChipMeeting';
import { showChipFault } from './showChipFault';
import { startCapture } from './startCapture';
import { transcribableStatusOf } from './transcribableStatusOf';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';

const MINUTE_MS = 60_000;

type Params = {
  readonly action: TranscribeAction;
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly title: string;
  readonly now: number;
};

type IntentParams = {
  readonly intent: TranscribeIntent;
};

type CallParams = {
  readonly call: ChipCall;
  readonly now: number;
};

type SavedParams = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly meetingKey: string;
  readonly title: string;
  readonly now: number;
};

const setIntent = ({ intent }: IntentParams): void => {
  useCallChipTranscribeStore.setState({ intent });
};

const callOfChip = (): ChipCall | null => {
  const chip = useCallChipStore.getState().state;
  return chip.kind === 'hidden' ? null : chip.call;
};

const clearIntent = (): void => setIntent({ intent: { kind: 'none' } });

const isHeldByRecorder = ({ meetingKey }: Pick<SavedParams, 'meetingKey'>): boolean => {
  const { snapshot } = useCallChipRecorderStore.getState();
  return (
    snapshot !== null &&
    snapshot.meetingKey === meetingKey &&
    snapshot.state !== 'idle' &&
    snapshot.state !== 'failed'
  );
};

const startOfCall = async ({ call, now }: CallParams): Promise<void> => {
  clearIntent();
  const status = await transcribableStatusOf();
  if (status === null) {
    return;
  }
  const meeting = await ensureMeetingOfCall({ call, now });
  if (!meeting.isOk) {
    return;
  }
  const meetingKey = meeting.value.id;
  useCallChipTranscribeStore.setState((current) => ({
    pendingStart: { meetingKey, call },
    adhocMeetingKeys:
      isAdHocMeetingOf({ meeting: call.key }) && !current.adhocMeetingKeys.includes(meetingKey)
        ? [...current.adhocMeetingKeys, meetingKey]
        : current.adhocMeetingKeys,
  }));
  try {
    await startCapture({ status, meetingKey, title: call.title });
  } catch (error: unknown) {
    if (isHeldByRecorder({ meetingKey })) {
      return;
    }
    dropPendingStart({ meetingKey });
    await abandonTranscribeStart({ meetingKey });
    throw error;
  }
};

const callToStart = ({ now }: Pick<Params, 'now'>): ChipCall | null => {
  const { intent } = useCallChipTranscribeStore.getState();
  const failed = intent.kind === 'fault' && intent.retry === 'transcribe' ? intent.call : null;
  if (failed === null) {
    return callOfChip();
  }
  const presence = useCallPresenceStore.getState().snapshot;
  return isCallStillOn({ call: failed, presence, now }) ? failed : null;
};

const beginTranscribe = async ({ now }: Pick<Params, 'now'>): Promise<void> => {
  const call = callToStart({ now });
  if (call === null || useCallChipTranscribeStore.getState().isStartAsked) {
    return;
  }
  useCallChipTranscribeStore.setState({ isStartAsked: true });
  try {
    await startOfCall({ call, now });
  } catch (error: unknown) {
    showChipFault({ title: TRANSCRIBE_CHIP_COPY.failedTitle, error, retry: 'transcribe', call });
  } finally {
    useCallChipTranscribeStore.setState({ isStartAsked: false });
  }
};

const keepSaved = ({ snapshot, meetingKey, title, now }: SavedParams): void => {
  if (snapshot === null || snapshot.meetingKey !== meetingKey) {
    return;
  }
  setIntent({
    intent: {
      kind: 'saved',
      meetingKey,
      title,
      minutes: Math.max(1, Math.round(snapshot.elapsedMs / MINUTE_MS)),
      savedAt: now,
    },
  });
};

const run = async ({ action, snapshot, title, now }: Params): Promise<void> => {
  if (action.kind === 'transcribe') {
    await beginTranscribe({ now });
    return;
  }
  if (action.kind === 'model-retry') {
    await transcribeCommands.retry();
    return;
  }
  if (action.kind === 'model-cancel') {
    const { intent } = useCallChipTranscribeStore.getState();
    await transcribeCommands.cancel();
    clearIntent();
    if (intent.kind === 'model') {
      dropPendingStart({ meetingKey: intent.meetingKey });
      await discardEmptyAdHocMeeting({ meetingKey: intent.meetingKey });
    }
    return;
  }
  if (action.kind === 'close-card') {
    clearIntent();
    return;
  }
  if (action.kind === 'recorder') {
    if (action.op === 'start') {
      callNoticeMemo.write(true);
    }
    if (action.op === 'stop') {
      dropPendingStart({ meetingKey: action.meetingKey });
      keepSaved({ snapshot, meetingKey: action.meetingKey, title, now });
      await closeAdHocMeetingEnd({ meetingKey: action.meetingKey, now });
      await discardEmptyAdHocMeeting({ meetingKey: action.meetingKey });
    }
    return;
  }
  if (
    action.kind === 'left-call' ||
    action.kind === 'back-in-call' ||
    action.kind === 'keep-going'
  ) {
    return;
  }
  if (action.kind === 'open-settings') {
    await meetingRecorderCommands.openSettings({ pane: action.pane });
    return;
  }
  clearIntent();
  await openChipMeeting({ meetingKey: action.meetingKey });
};

export const runTranscribeAction = async ({
  action,
  snapshot,
  title,
  now,
}: Params): Promise<void> => {
  try {
    await run({ action, snapshot, title, now });
  } catch (error: unknown) {
    showChipFault({
      title: TRANSCRIBE_CHIP_COPY.actionFailedTitle,
      error,
      retry: null,
      call: null,
    });
  }
};
