import { toCommandError, type CommandError } from '../../shared/lib/invokeCommand';
import { voiceCaptureCancel } from './commands/voiceCaptureCancel';
import { voiceCaptureStart } from './commands/voiceCaptureStart';
import { voiceCaptureStop } from './commands/voiceCaptureStop';
import type { VoiceLanguage, VoiceLanguageHints } from './voiceTypes';
import { windowVoiceRelease } from './windowVoiceRelease';

export type FaultParams = {
  readonly error: CommandError;
};

type Params = {
  readonly windowLabel: string;
  readonly getLanguage: () => VoiceLanguage;
  readonly getVocabulary: () => ReadonlyArray<string>;
  readonly getLanguageHints: () => VoiceLanguageHints;
  readonly onFault: (params: FaultParams) => void;
};

type Hold = {
  captureId: string | null;
  isReleased: boolean;
  isAborted: boolean;
};

type HoldParams = {
  readonly hold: Hold;
};

type FailParams = {
  readonly rejection: unknown;
};

type FinishParams = HoldParams & {
  readonly captureId: string;
};

export type TalkHold = {
  readonly press: () => void;
  readonly release: () => void;
  readonly abort: () => void;
  readonly whenIdle: () => Promise<void>;
};

export const talkHoldOf = ({
  windowLabel,
  getLanguage,
  getVocabulary,
  getLanguageHints,
  onFault,
}: Params): TalkHold => {
  let live: Hold | null = null;
  let work: Promise<void> = Promise.resolve();

  const fail = ({ rejection }: FailParams): void => onFault({ error: toCommandError(rejection) });

  const finish = async ({ hold, captureId }: FinishParams): Promise<void> => {
    if (live === hold) {
      live = null;
    }
    const call = hold.isAborted ? voiceCaptureCancel : voiceCaptureStop;
    try {
      await call({ captureId });
    } catch (rejection: unknown) {
      fail({ rejection });
    }
  };

  const open = async ({ hold }: HoldParams): Promise<void> => {
    try {
      await windowVoiceRelease.whenDone();
      const { captureId } = await voiceCaptureStart({
        windowLabel,
        language: getLanguage(),
        vocabulary: getVocabulary(),
        ...getLanguageHints(),
      });
      hold.captureId = captureId;
      if (hold.isReleased || hold.isAborted) {
        await finish({ hold, captureId });
      }
    } catch (rejection: unknown) {
      if (live === hold) {
        live = null;
      }
      fail({ rejection });
    }
  };

  return {
    press: () => {
      if (live !== null && !live.isAborted) {
        return;
      }
      const hold: Hold = { captureId: null, isReleased: false, isAborted: false };
      const isAfterAbort = live !== null;
      live = hold;
      work = isAfterAbort ? work.then(() => open({ hold })) : open({ hold });
    },
    release: () => {
      if (live === null) {
        return;
      }
      const hold = live;
      hold.isReleased = true;
      if (hold.captureId !== null) {
        work = finish({ hold, captureId: hold.captureId });
      }
    },
    abort: () => {
      if (live === null) {
        return;
      }
      const hold = live;
      hold.isAborted = true;
      if (hold.captureId !== null) {
        work = finish({ hold, captureId: hold.captureId });
      }
    },
    whenIdle: () => work,
  };
};
