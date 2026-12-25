import type { ModelState } from '../../../shared/speechModel/transcribeTypes';
import { formatBytes } from '../../../shared/utils/formatBytes';
import { languageNameOf } from '../languageNameOf';
import { isReplyVoiceOnItsWay } from './isReplyVoiceOnItsWay';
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

type VoiceParams = Pick<ReplyVoice, 'model'>;

type LanguageParams = Pick<ReplyVoice, 'language'>;

type StateParams = SizeParams & {
  readonly state: ModelState;
};

const READS = 'Reads aloud the answers to what you say.';

const voiceBytesOf = ({ voices }: SizeParams): number =>
  voices.reduce((total, { model }) => total + model.sizeBytes, 0);

const voiceSizeOf = ({ voices }: SizeParams): string =>
  formatBytes({ bytes: voiceBytesOf({ voices }) });

const donePercentOf = ({ model }: VoiceParams): number =>
  model.sizeBytes === 0 ? 0 : Math.min(100, Math.floor((model.doneBytes * 100) / model.sizeBytes));

const voiceNameOf = ({ language }: LanguageParams): string =>
  languageNameOf({ code: language }) ?? language;

const inState = ({ voices, state }: StateParams): ReplyVoice | undefined =>
  voices.find(({ model }) => model.state === state);

const onItsWayLineOf = ({ voices }: SizeParams): string | null => {
  const onTheirWay = voices.filter(({ model }) => isReplyVoiceOnItsWay({ state: model.state }));
  const current =
    inState({ voices: onTheirWay, state: 'downloading' }) ??
    inState({ voices: onTheirWay, state: 'verifying' }) ??
    onTheirWay[0];
  if (current === undefined) {
    return null;
  }
  const name = voiceNameOf(current);
  const line =
    current.model.state === 'verifying'
      ? `Checking the ${name} voice.`
      : `Downloading the ${name} voice, ${donePercentOf(current)}% of ${voiceSizeOf({ voices: [current] })}.`;
  const next = onTheirWay.filter((voice) => voice !== current).map(voiceNameOf);
  return next.length === 0 ? line : `${line} Next: ${next.join(', ')}.`;
};

export const replyVoiceRowOf = ({ voices, isOn }: Params): ReplyVoiceRow | null => {
  if (voices.length === 0) {
    return null;
  }
  const onItsWay = onItsWayLineOf({ voices });
  if (onItsWay !== null) {
    return { line: onItsWay, isProblem: false, action: 'cancel' };
  }
  const missing = voices.filter(({ model }) => model.state !== 'ready');
  const failed = inState({ voices, state: 'failed' });
  if (isOn && failed !== undefined) {
    return {
      line: replyFailureTextOf({
        model: failed.model,
        neededBytes: voiceBytesOf({ voices: missing }),
      }),
      isProblem: true,
      action: 'retry',
    };
  }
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
