import type {
  ListenAwayParams,
  ListenBeginParams,
  ListenEndParams,
  ListenOpenParams,
  ListenShowParams,
  ListenTellParams,
  SetFn,
  SpokenHearParams,
  SpokenTargetParams,
} from './types';

type Deps = {
  readonly set: SetFn;
};

const CLOSED_KEPT = 32;

export const createListenActions = ({ set }: Deps) => ({
  voiceListenBegin: ({ token, windowLabel }: ListenBeginParams): void => {
    set({
      voiceListening: {
        token,
        windowLabel,
        listenId: null,
        state: 'starting',
        isAway: false,
        closedPhraseIds: [],
      },
      voiceListenNote: null,
      voiceNoticeDismissedKey: null,
      voiceLevel: 0,
    });
  },
  voiceListenOpen: ({ token, listenId }: ListenOpenParams): void => {
    set((state) => {
      const live = state.voiceListening;
      if (live === null || live.token !== token) {
        return {};
      }
      return {
        voiceListening: {
          ...live,
          listenId,
          state: live.state === 'starting' ? 'listening' : live.state,
        },
      };
    });
  },
  voiceListenShow: ({ listenId, state: shown }: ListenShowParams): void => {
    set((state) => {
      const live = state.voiceListening;
      if (live === null || live.listenId !== listenId) {
        return {};
      }
      return {
        voiceListening: { ...live, state: shown },
        voiceLevel: shown === 'listening' ? state.voiceLevel : 0,
      };
    });
  },
  voiceListenAway: ({ token, isAway }: ListenAwayParams): void => {
    set((state) => {
      const live = state.voiceListening;
      if (live === null || live.token !== token) {
        return {};
      }
      return { voiceListening: { ...live, isAway } };
    });
  },
  voiceListenTell: ({ note }: ListenTellParams): void => {
    set({ voiceListenNote: note, voiceNoticeDismissedKey: null });
  },
  voiceListenEnd: ({ note }: ListenEndParams): void => {
    set((state) => ({
      voiceListening: null,
      voiceListenNote: note,
      voiceNoticeDismissedKey: null,
      voiceLevel: state.voiceMic === 'listening' ? state.voiceLevel : 0,
      voiceSpoken: state.voiceSpoken.filter((spoken) => spoken.isFinal),
    }));
  },
  voiceSpokenHear: ({ spoken }: SpokenHearParams): void => {
    set((state) => {
      const live = state.voiceListening;
      if (live === null || live.closedPhraseIds.includes(spoken.id)) {
        return {};
      }
      const known = state.voiceSpoken.find((candidate) => candidate.id === spoken.id);
      if (known?.isFinal === true) {
        return {};
      }
      const next = {
        ...spoken,
        workspaceId: known === undefined ? spoken.workspaceId : known.workspaceId,
      };
      return {
        voiceSpoken:
          known === undefined
            ? [...state.voiceSpoken, next]
            : state.voiceSpoken.map((candidate) => (candidate.id === spoken.id ? next : candidate)),
        voiceListening: spoken.isFinal
          ? { ...live, closedPhraseIds: [...live.closedPhraseIds, spoken.id].slice(-CLOSED_KEPT) }
          : live,
      };
    });
  },
  voiceSpokenForget: (): void => {
    set((state) => ({ voiceSpoken: state.voiceSpoken.filter((spoken) => !spoken.isFinal) }));
  },
  voiceSpokenDrop: ({ id }: SpokenTargetParams): void => {
    set((state) => {
      const live = state.voiceListening;
      return {
        voiceSpoken: state.voiceSpoken.filter((spoken) => spoken.id !== id),
        voiceListening:
          live === null || live.closedPhraseIds.includes(id)
            ? live
            : { ...live, closedPhraseIds: [...live.closedPhraseIds, id].slice(-CLOSED_KEPT) },
      };
    });
  },
});
