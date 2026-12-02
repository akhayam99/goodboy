import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { parsedModelStatusOf } from '../../transcribe/parsedModelStatusOf';
import { transcribeCommands } from '../../transcribe/transcribeCommands';
import type { ModelStatus } from '../../transcribe/transcribeTypes';
import { abandonTranscribeStart } from './abandonTranscribeStart';
import { applyChipInput } from './applyChipInput';
import type { TranscribeAction } from './callChipTranscribeTypes';
import { useCallChipStore } from './callChipStore';
import { discardEmptyAdHocMeeting } from './discardEmptyAdHocMeeting';
import { useCallChipTranscribeStore, type TranscribeIntent } from './callChipTranscribeStore';
import type { ChipCall } from './callChipTypes';
import { ensureMeetingOfCall } from './ensureMeetingOfCall';
import { openChipMeeting } from './openChipMeeting';
import { reportChipError } from './reportChipError';

const MINUTE_MS = 60_000;
const UNAVAILABLE_TITLE = "Transcription isn't available on this Mac";
const UNAVAILABLE_LINE = "The speech model isn't offered for this build.";

type Params = {
  readonly action: TranscribeAction;
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly title: string;
  readonly now: number;
};

type IntentParams = {
  readonly intent: TranscribeIntent;
};

type SavedParams = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly meetingKey: string;
  readonly title: string;
  readonly isAuto: boolean;
};

const setIntent = ({ intent }: IntentParams): void => {
  useCallChipTranscribeStore.setState({ intent });
};

const callOfChip = (): ChipCall | null => {
  const chip = useCallChipStore.getState().state;
  return chip.kind === 'hidden' ? null : chip.call;
};

const clearIntent = (): void => setIntent({ intent: { kind: 'none' } });

type CaptureParams = {
  readonly status: ModelStatus;
  readonly meetingKey: string;
  readonly title: string;
};

const startCapture = async ({ status, meetingKey, title }: CaptureParams): Promise<void> => {
  if (status.state === 'ready') {
    await meetingRecorderCommands.start({ meetingKey, hasConsent: false });
    return;
  }
  setIntent({ intent: { kind: 'model', meetingKey, title } });
  if (status.state === 'idle' || status.state === 'failed') {
    await transcribeCommands.retry();
  }
};

const beginTranscribe = async ({ now }: Pick<Params, 'now'>): Promise<void> => {
  const call = callOfChip();
  if (call === null) {
    return;
  }
  const status = parsedModelStatusOf({ value: await transcribeCommands.status() });
  if (status === null || status.state === 'not-offered' || status.state === 'unpublished') {
    reportChipError({ title: UNAVAILABLE_TITLE, error: new Error(UNAVAILABLE_LINE) });
    return;
  }
  const meeting = await ensureMeetingOfCall({ call, now });
  if (!meeting.isOk) {
    return;
  }
  const meetingKey = meeting.value.id;
  if (call.link === null) {
    useCallChipTranscribeStore.setState((current) => ({
      adhocMeetingKeys: [...current.adhocMeetingKeys, meetingKey],
    }));
  }
  try {
    await startCapture({ status, meetingKey, title: call.title });
  } catch (error: unknown) {
    await abandonTranscribeStart({ meetingKey });
    throw error;
  }
  applyChipInput({ input: { kind: 'accepted', callId: call.id }, now });
};

const keepSaved = ({ snapshot, meetingKey, title, isAuto }: SavedParams): void => {
  if (snapshot === null || snapshot.meetingKey !== meetingKey) {
    return;
  }
  setIntent({
    intent: {
      kind: 'saved',
      meetingKey,
      title,
      minutes: Math.max(1, Math.round(snapshot.elapsedMs / MINUTE_MS)),
      isLeft: isAuto && snapshot.pauseCause === 'left',
    },
  });
  useCallChipTranscribeStore.setState({ note: null });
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
      await discardEmptyAdHocMeeting({ meetingKey: intent.meetingKey });
    }
    return;
  }
  if (action.kind === 'close-saved') {
    clearIntent();
    return;
  }
  if (action.kind === 'recorder') {
    if (action.op === 'stop') {
      keepSaved({
        snapshot,
        meetingKey: action.meetingKey,
        title,
        isAuto: action.isAuto === true,
      });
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
    reportChipError({ title: "Couldn't complete that from the call chip", error });
  }
};
