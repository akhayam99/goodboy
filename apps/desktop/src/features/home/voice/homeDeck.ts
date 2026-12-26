import type { OpenQuestion, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { selectColumnPlace } from '../../../shared/navigation/selectColumnPlace';

type StepParams = {
  readonly by: -1 | 1;
};

export type HomeCard = Readonly<{
  sessionId: SessionId;
  kind: 'question' | 'permission' | 'move' | 'lead' | 'browser' | 'unsent' | 'none';
  headline: string;
  question: OpenQuestion | null;
  inViewSinceMs: () => number | null;
  step: (params: StepParams) => boolean;
}>;

type ShowParams = {
  readonly card: HomeCard;
};

type CardParams = {
  readonly state: AppStore;
};

let shown: HomeCard | null = null;

export const homeDeck = {
  show: ({ card }: ShowParams): (() => void) => {
    shown = card;
    return () => {
      shown = shown === card ? null : shown;
    };
  },
  card: ({ state }: CardParams): HomeCard | null =>
    selectColumnPlace({ state }) === 'home' ? shown : null,
};
