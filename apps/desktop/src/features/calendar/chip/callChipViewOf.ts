import { linkHostOf } from '../linkHostOf';
import type { TranscribeView } from './callChipTranscribeTypes';
import type { ChipState, ChipView } from './callChipTypes';
import { chipDecisionOf } from './chipDecisionOf';
import type { RecordClock } from './chipFaceTypes';
import { isAdHocMeetingOf } from './isAdHocMeetingOf';

type Params = {
  readonly state: ChipState;
  readonly canTranscribe: boolean;
  readonly transcribe: TranscribeView | null;
  readonly now: number;
};

type QuietParams = {
  readonly transcribe: TranscribeView | null;
  readonly now: number;
};

const quietClockOf = ({ transcribe, now }: QuietParams): RecordClock | null => {
  if (transcribe === null || transcribe.kind !== 'transcribing') {
    return null;
  }
  if (transcribe.phase === 'writing' || chipDecisionOf({ view: transcribe, now }) !== null) {
    return null;
  }
  return { elapsedMs: transcribe.elapsedMs, runningSince: transcribe.runningSince };
};

export const callChipViewOf = ({
  state,
  canTranscribe,
  transcribe,
  now,
}: Params): ChipView | null => {
  const recording = quietClockOf({ transcribe, now });
  const isReminder = state.kind !== 'hidden' && state.kind !== 'offered';
  if (transcribe !== null && !(recording !== null && isReminder)) {
    return transcribe;
  }
  if (state.kind === 'hidden') {
    return null;
  }
  const { call } = state;
  if (state.kind === 'offered') {
    return {
      kind: 'offered',
      title: call.title,
      app: state.app,
      start: call.start,
      isOnCalendar: !isAdHocMeetingOf({ meeting: call.key }),
      canJoin: state.app !== null && !state.isJoined && call.link !== null,
    };
  }
  if (state.kind === 'soon') {
    return {
      kind: 'soon',
      title: call.title,
      start: call.start,
      canJoin: call.link !== null,
      recording,
    };
  }
  if (state.kind === 'countdown') {
    return {
      kind: 'countdown',
      title: call.title,
      start: call.start,
      canJoin: call.link !== null,
      canTranscribe: canTranscribe && recording === null,
      recording,
    };
  }
  const host = call.link === null ? '' : (linkHostOf({ link: call.link }) ?? call.link);
  return { kind: 'check-link', title: call.title, host };
};
