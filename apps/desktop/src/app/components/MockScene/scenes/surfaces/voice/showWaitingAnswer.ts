import type { Session, VoiceFocusRef } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { waitingAnswerOf } from './waitingAnswerOf';

type Params = {
  readonly waiting: ReadonlyArray<Session>;
};

export const showWaitingAnswer = ({ waiting }: Params): void => {
  const refs = waiting.map((session): VoiceFocusRef => ({
    kind: 'session',
    id: session.id,
    label: session.goal,
  }));
  const markdown = waitingAnswerOf({ count: waiting.length });
  useAppStore.setState((state) => ({
    voiceTurns: Object.fromEntries(
      Object.entries(state.voiceTurns).map(([id, turn]) => [
        id,
        {
          ...turn,
          items: turn.items.map((item) =>
            item.kind === 'answer' ? { ...item, markdown, refs } : item,
          ),
        },
      ]),
    ),
  }));
};
