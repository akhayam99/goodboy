import type { CardDismissParams, SetFn } from '../types';

type Deps = {
  readonly set: SetFn;
};

export const createCardActions = ({ set }: Deps) => ({
  voiceCardDismiss: ({ key }: CardDismissParams): void => {
    set({ voiceCardDismissedKey: key });
  },
  voiceNoticeDismiss: ({ key }: CardDismissParams): void => {
    set({ voiceNoticeDismissedKey: key });
  },
});
