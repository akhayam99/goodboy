import { VOICE_UNLOADED_LINE } from '../../../features/voice/voiceUnloadedLine';
import type { VoiceHeard } from './state';
import type {
  HearFailedParams,
  HearPartialParams,
  HeardTargetParams,
  ListenParams,
  MarkUnloadedParams,
  SetFn,
  SetVoiceDraftParams,
  SetVoiceLevelParams,
  SetVoiceMicParams,
} from './types';

type Deps = {
  readonly set: SetFn;
};

type ShowHeardParams = {
  readonly heard: VoiceHeard;
};

export const createHeardActions = ({ set }: Deps) => ({
  voiceShowHeard: ({ heard }: ShowHeardParams): void => {
    set({ voiceHeard: heard });
  },
  voiceListen: ({ captureId, startedAtMs = Date.now() }: ListenParams): void => {
    set({
      voiceMic: 'listening',
      voiceLevel: 0,
      voiceHeard: {
        id: crypto.randomUUID(),
        captureId,
        said: '',
        pendingWords: '',
        source: 'voice',
        language: null,
        verdict: 'listening',
        startedAtMs,
        error: null,
      },
    });
  },
  voiceHearPartial: ({ captureId, committed, pendingWords, language }: HearPartialParams): void => {
    set((state) => {
      const heard = state.voiceHeard;
      if (heard === null || heard.verdict !== 'listening') {
        return {};
      }
      if (heard.captureId !== null && heard.captureId !== captureId) {
        return {};
      }
      return {
        voiceHeard: { ...heard, captureId, said: committed, pendingWords, language },
        voiceLanguage: {
          ...state.voiceLanguage,
          detected: language === 'auto' ? state.voiceLanguage.detected : language,
        },
      };
    });
  },
  voiceHearFailed: ({ error }: HearFailedParams): void => {
    set((state) => {
      const heard = state.voiceHeard;
      if (heard === null) {
        return {};
      }
      return {
        voiceHeard: {
          ...heard,
          pendingWords: '',
          verdict: error === null ? 'unheard' : 'failed',
          error,
        },
      };
    });
  },
  voiceMarkUnloaded: ({ heardId, said, language }: MarkUnloadedParams): void => {
    set((state) => {
      const heard = state.voiceHeard;
      if (heard === null || heard.id !== heardId) {
        return {};
      }
      return {
        voiceHeard: {
          ...heard,
          said,
          pendingWords: '',
          language,
          verdict: 'unloaded',
          error: VOICE_UNLOADED_LINE,
        },
      };
    });
  },
  voiceStartReload: ({ heardId }: HeardTargetParams): void => {
    set((state) => {
      const heard = state.voiceHeard;
      if (heard === null || heard.id !== heardId || heard.verdict !== 'unloaded') {
        return {};
      }
      return { voiceHeard: { ...heard, verdict: 'working', error: null } };
    });
  },
  voiceForgetHeard: (): void => {
    set((state) => ({
      voiceHeard: null,
      voiceMic: state.voiceMic === 'listening' ? 'ready' : state.voiceMic,
    }));
  },
  setVoiceDraft: ({ text }: SetVoiceDraftParams): void => {
    set({ voiceDraft: text });
  },
  setVoiceMic: ({ mic }: SetVoiceMicParams): void => {
    if (mic === 'blocked' || mic === 'downloading') {
      set({ voiceMic: mic, voiceLevel: 0, voiceListenNote: null, voiceNoticeDismissedKey: null });
      return;
    }
    set((state) =>
      mic === 'listening' || state.voiceListening?.state === 'listening'
        ? { voiceMic: mic }
        : { voiceMic: mic, voiceLevel: 0 },
    );
  },
  setVoiceLevel: ({ level }: SetVoiceLevelParams): void => {
    set((state) =>
      state.voiceMic === 'listening' || state.voiceListening?.state === 'listening'
        ? { voiceLevel: level }
        : {},
    );
  },
});
