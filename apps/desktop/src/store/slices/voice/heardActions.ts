import { VOICE_UNLOADED_LINE } from '../../../features/voice/voiceUnloadedLine';
import type { VoiceHeard } from './state';
import type {
  HearFailedParams,
  HearPartialParams,
  HeardTargetParams,
  ListenParams,
  MarkUnloadedParams,
  SetFn,
  SetVoiceLevelParams,
  SetVoiceMicParams,
  SinkFloatParams,
} from './types';

type Deps = {
  readonly set: SetFn;
};

type ShowHeardParams = {
  readonly heard: VoiceHeard;
  readonly isFloating?: boolean;
};

type TextParams = {
  readonly text: string;
};

type Split = {
  readonly stable: string;
  readonly tail: string;
};

const TAIL_WORDS = 2;

const splitTail = ({ text }: TextParams): Split => {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '');
  const cut = Math.max(0, words.length - TAIL_WORDS);
  const stable = words.slice(0, cut).join(' ');
  return { stable: stable === '' ? '' : `${stable} `, tail: words.slice(cut).join(' ') };
};

export const createHeardActions = ({ set }: Deps) => ({
  voiceShowHeard: ({ heard, isFloating = false }: ShowHeardParams): void => {
    if (heard.source !== 'typed') {
      set({ voiceHeard: heard });
      return;
    }
    set({ voiceHeard: heard, voiceFloatId: isFloating ? crypto.randomUUID() : null });
  },
  voiceListen: ({ captureId, isFloating = false }: ListenParams): void => {
    set({
      voiceMic: 'listening',
      voiceLevel: 0,
      voiceFloatId: isFloating ? crypto.randomUUID() : null,
      voiceHeard: {
        id: crypto.randomUUID(),
        captureId,
        said: '',
        partial: '',
        source: 'voice',
        language: null,
        verdict: 'listening',
        error: null,
      },
    });
  },
  voiceHearPartial: ({ captureId, text, language }: HearPartialParams): void => {
    set((state) => {
      const heard = state.voiceHeard;
      if (heard === null || heard.verdict !== 'listening') {
        return {};
      }
      if (heard.captureId !== null && heard.captureId !== captureId) {
        return {};
      }
      const { stable, tail } = splitTail({ text });
      return {
        voiceHeard: { ...heard, captureId, said: stable, partial: tail, language },
        voiceLanguage: { ...state.voiceLanguage, detected: language },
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
          partial: '',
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
          partial: '',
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
      voiceFloatId: null,
      voiceMic: state.voiceMic === 'listening' ? 'ready' : state.voiceMic,
    }));
  },
  voiceSinkFloat: ({ floatId }: SinkFloatParams): void => {
    set((state) => (state.voiceFloatId === floatId ? { voiceFloatId: null } : {}));
  },
  setVoiceMic: ({ mic }: SetVoiceMicParams): void => {
    set(mic === 'listening' ? { voiceMic: mic } : { voiceMic: mic, voiceLevel: 0 });
  },
  setVoiceLevel: ({ level }: SetVoiceLevelParams): void => {
    set((state) => (state.voiceMic === 'listening' ? { voiceLevel: level } : {}));
  },
});
