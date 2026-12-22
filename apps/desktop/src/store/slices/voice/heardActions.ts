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
  SinkPeekParams,
} from './types';

type Deps = {
  readonly set: SetFn;
};

type ShowHeardParams = {
  readonly heard: VoiceHeard;
  readonly isFloating?: boolean;
};

export const createHeardActions = ({ set }: Deps) => ({
  voiceShowHeard: ({ heard, isFloating = false }: ShowHeardParams): void => {
    if (heard.source !== 'typed') {
      set({ voiceHeard: heard });
      return;
    }
    set({ voiceHeard: heard, voicePeekId: isFloating ? crypto.randomUUID() : null });
  },
  voiceListen: ({ captureId, isFloating = false }: ListenParams): void => {
    set({
      voiceMic: 'listening',
      voiceLevel: 0,
      voicePeekId: isFloating ? crypto.randomUUID() : null,
      voiceHeard: {
        id: crypto.randomUUID(),
        captureId,
        said: '',
        pendingWords: 0,
        source: 'voice',
        language: null,
        verdict: 'listening',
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
          pendingWords: 0,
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
          pendingWords: 0,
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
      voicePeekId: null,
      voiceMic: state.voiceMic === 'listening' ? 'ready' : state.voiceMic,
    }));
  },
  voiceSinkPeek: ({ peekId }: SinkPeekParams): void => {
    set((state) => (state.voicePeekId === peekId ? { voicePeekId: null } : {}));
  },
  setVoiceDraft: ({ text }: SetVoiceDraftParams): void => {
    set({ voiceDraft: text });
  },
  setVoiceMic: ({ mic }: SetVoiceMicParams): void => {
    set(mic === 'listening' ? { voiceMic: mic } : { voiceMic: mic, voiceLevel: 0 });
  },
  setVoiceLevel: ({ level }: SetVoiceLevelParams): void => {
    set((state) => (state.voiceMic === 'listening' ? { voiceLevel: level } : {}));
  },
});
