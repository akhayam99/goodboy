import { formatClock } from '../../../shared/utils/time/formatClock';
import { formatRecordingClock } from '../../meeting-recorder/formatRecordingClock';
import { recordingClockMsOf } from '../../meeting-recorder/recordingClockMsOf';
import type { RecordClock } from './chipFaceTypes';
import { untilDurationOf } from './untilDurationOf';

const MINUTE_MS = 60_000;
const SECOND_MS = 1_000;

export type ChipTime =
  | Readonly<{ kind: 'start'; start: number }>
  | Readonly<{ kind: 'since'; at: number }>
  | Readonly<{ kind: 'left'; until: number }>
  | Readonly<{ kind: 'record'; clock: RecordClock }>
  | Readonly<{ kind: 'minutes'; minutes: number }>
  | Readonly<{ kind: 'percent'; percent: number }>;

type Params = {
  readonly time: ChipTime;
  readonly now: number;
};

type StartParams = {
  readonly start: number;
  readonly now: number;
};

const startTextOf = ({ start, now }: StartParams): string => {
  const until = untilDurationOf({ start, now });
  if (until !== null) {
    return `in ${until.endsWith('m') ? `${until.slice(0, -1)} min` : until}`;
  }
  const minutes = Math.floor((now - start) / MINUTE_MS);
  return minutes < 1 ? 'Started now' : `Started ${minutes} min ago`;
};

export const chipTimeOf = ({ time, now }: Params): string => {
  if (time.kind === 'start') {
    return startTextOf({ start: time.start, now });
  }
  if (time.kind === 'since') {
    return `since ${formatClock({ at: time.at })}`;
  }
  if (time.kind === 'left') {
    const total = Math.max(0, Math.ceil((time.until - now) / SECOND_MS));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }
  if (time.kind === 'record') {
    return formatRecordingClock({ ms: recordingClockMsOf({ ...time.clock, now }) });
  }
  if (time.kind === 'minutes') {
    return `${time.minutes} min`;
  }
  return `${time.percent}%`;
};
