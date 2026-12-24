import type { ModelState } from '../../../shared/speechModel/transcribeTypes';
import { formatBytes } from '../../../shared/utils/formatBytes';
import { replyFailureTextOf } from './replyFailureTextOf';
import type { ReplyVoice } from './replyTypes';

export type ReplyVoiceAction = 'cancel' | 'retry' | 'download' | 'remove';

export type ReplyVoiceRow = {
  readonly line: string;
  readonly isProblem: boolean;
  readonly action: ReplyVoiceAction | null;
};

type SizeParams = {
  readonly voices: ReadonlyArray<ReplyVoice>;
};

type Params = SizeParams & {
  readonly isOn: boolean;
};

type StateParams = SizeParams & {
  readonly state: ModelState;
};

const READS = 'Reads aloud the answers to what you say.';

const voiceBytesOf = ({ voices }: SizeParams): number =>
  voices.reduce((total, { model }) => total + model.sizeBytes, 0);

const voiceSizeOf = ({ voices }: SizeParams): string =>
  formatBytes({ bytes: voiceBytesOf({ voices }) });

const donePercentOf = ({ voices }: SizeParams): number => {
  const total = voiceBytesOf({ voices });
  const done = voices.reduce(
    (sum, { model }) => sum + (model.state === 'ready' ? model.sizeBytes : model.doneBytes),
    0,
  );
  return total === 0 ? 0 : Math.min(100, Math.floor((done * 100) / total));
};

const hasState = ({ voices, state }: StateParams): boolean =>
  voices.some(({ model }) => model.state === state);

export const replyVoiceRowOf = ({ voices, isOn }: Params): ReplyVoiceRow | null => {
  if (voices.length === 0) {
    return null;
  }
  if (hasState({ voices, state: 'downloading' })) {
    return {
      line: `Downloading the voice, ${donePercentOf({ voices })}% of ${voiceSizeOf({ voices })}.`,
      isProblem: false,
      action: 'cancel',
    };
  }
  if (hasState({ voices, state: 'verifying' })) {
    return { line: 'Checking the voice.', isProblem: false, action: null };
  }
  const failed = voices.find(({ model }) => model.state === 'failed');
  if (isOn && failed !== undefined) {
    return { line: replyFailureTextOf(failed), isProblem: true, action: 'retry' };
  }
  const missing = voices.filter(({ model }) => model.state !== 'ready');
  if (isOn && missing.length > 0) {
    return {
      line: `${READS} ${voiceSizeOf({ voices: missing })} left to download.`,
      isProblem: false,
      action: 'download',
    };
  }
  const ready = voices.filter(({ model }) => model.state === 'ready');
  if (ready.length === 0) {
    return {
      line: `${READS} One download of ${voiceSizeOf({ voices })}.`,
      isProblem: false,
      action: null,
    };
  }
  return {
    line: `${READS} ${voiceSizeOf({ voices: ready })} on disk.`,
    isProblem: false,
    action: 'remove',
  };
};
