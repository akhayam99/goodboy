import type { CallPresenceKind } from '@goodboy/types';
import { create } from 'zustand';

export type ActiveOffer = Readonly<{
  callId: string;
  family: string;
  kind: CallPresenceKind;
  episodeKey: string;
}>;

type CallOfferState = {
  readonly handled: ReadonlyArray<string>;
  readonly answered: ReadonlyArray<string>;
  readonly active: ActiveOffer | null;
  readonly silencedUntil: number;
};

export const useCallOfferStore = create<CallOfferState>(() => ({
  handled: [],
  answered: [],
  active: null,
  silencedUntil: 0,
}));
