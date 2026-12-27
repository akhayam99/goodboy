import { copyToClipboard } from '@goodboy/ui';
import type { GetFn, SetFn } from '../../../slice-types';
import { CHECK_STATE } from '../../notifications/errorRecovery';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly ownText: string;
};

const TITLE = "Your answer wasn't sent";

const MESSAGE = 'The question was answered or closed somewhere else first.';

export const answerNotAsked = ({ set, get, ownText }: Params): void =>
  set((state) => ({
    undoNotices: [
      ...state.undoNotices,
      {
        id: crypto.randomUUID(),
        toast: {
          kind: 'warning',
          title: TITLE,
          message: MESSAGE,
          ...(ownText !== '' && {
            persist: true,
            action: {
              label: 'Copy your answer',
              onClick: () => {
                copyToClipboard({ text: ownText }).catch((error: unknown) => {
                  void get().reportError({
                    recovery: CHECK_STATE,
                    title: "Couldn't copy your answer",
                    error,
                  });
                });
              },
            },
          }),
        },
      },
    ],
  }));
