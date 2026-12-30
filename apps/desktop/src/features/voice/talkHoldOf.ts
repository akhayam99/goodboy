import { toCommandError, type CommandError } from '../../shared/lib/invokeCommand';
import { voiceCaptureCancel } from './commands/voiceCaptureCancel';
import { voiceCaptureKeep } from './commands/voiceCaptureKeep';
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
  readonly getAwaited: () => ReadonlyArray<string>;
  readonly onKept: (params: CaptureParams) => void;
  readonly onFault: (params: FaultParams) => void;
};

type Hold = {
  captureId: string | null;
  isKept: boolean;
  isAborted: boolean;
};

type HoldParams = {
  readonly hold: Hold;
};

type OpenParams = HoldParams & {
  readonly isQuiet: boolean;
};

type EndParams = HoldParams & {
  readonly call: (params: CaptureParams) => Promise<void>;
};

type CaptureParams = {
  readonly captureId: string;
};

type NextParams = {
  readonly step: () => Promise<void>;
};

export type TalkHold = {
  readonly arm: () => void;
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
  getAwaited,
  onKept,
  onFault,
}: Params): TalkHold => {
  let live: Hold | null = null;
  let work: Promise<void> = Promise.resolve();

  const next = ({ step }: NextParams): void => {
    work = work.then(step).catch((rejection: unknown) => {
      onFault({ error: toCommandError(rejection) });
    });
  };

  const open = async ({ hold, isQuiet }: OpenParams): Promise<void> => {
    await windowVoiceRelease.whenDone();
    const { captureId } = await voiceCaptureStart({
      windowLabel,
      language: getLanguage(),
      vocabulary: getVocabulary(),
      ...getLanguageHints(),
      isQuiet,
      awaited: isQuiet ? [] : getAwaited(),
    });
    hold.captureId = captureId;
  };

  const arm = async ({ hold }: HoldParams): Promise<void> => {
    try {
      await open({ hold, isQuiet: true });
    } catch (rejection: unknown) {
      const { kind } = toCommandError(rejection);
      console.warn(`the microphone did not open early, a real hold tries again: ${kind}`);
    }
  };

  const keep = async ({ hold }: HoldParams): Promise<void> => {
    if (hold.isAborted) {
      return;
    }
    const { captureId } = hold;
    if (captureId === null) {
      await open({ hold, isQuiet: false });
      if (hold.captureId !== null) {
        onKept({ captureId: hold.captureId });
      }
      return;
    }
    hold.captureId = null;
    onKept({ captureId });
    await voiceCaptureKeep({ captureId, awaited: getAwaited() });
    hold.captureId = captureId;
  };

  const end = async ({ hold, call }: EndParams): Promise<void> => {
    const { captureId } = hold;
    if (captureId === null) {
      return;
    }
    hold.captureId = null;
    await call({ captureId });
  };

  const start = (): Hold => {
    const hold: Hold = { captureId: null, isKept: false, isAborted: false };
    live = hold;
    next({ step: () => arm({ hold }) });
    return hold;
  };

  return {
    arm: () => {
      if (live === null) {
        start();
      }
    },
    press: () => {
      const hold = live ?? start();
      if (hold.isKept) {
        return;
      }
      hold.isKept = true;
      next({ step: () => keep({ hold }) });
    },
    release: () => {
      const hold = live;
      live = null;
      if (hold !== null) {
        next({ step: () => end({ hold, call: voiceCaptureStop }) });
      }
    },
    abort: () => {
      const hold = live;
      live = null;
      if (hold !== null) {
        hold.isAborted = true;
        next({ step: () => end({ hold, call: voiceCaptureCancel }) });
      }
    },
    whenIdle: () => work,
  };
};
