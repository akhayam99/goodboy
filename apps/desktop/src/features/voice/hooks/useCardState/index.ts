import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';
import type { CardPlace } from '../../cardPlaceOf';
import { cardViewOf, type CardView } from '../../cardViewOf';
import { heardTurnIdOf } from '../../heardTurnIdOf';
import { isTurnHere } from '../../isTurnHere';
import { noticeCardOf } from '../../noticeCardOf';
import { openChoiceTurnIdOf } from '../../openChoiceTurnIdOf';
import { planHereOf } from '../../planHereOf';
import { useCardPlace } from '../useCardPlace';
import { useIsPaneOpen } from '../useIsPaneOpen';

const NONE: CardView = { kind: 'none' };

export type CardState = {
  readonly view: CardView;
  readonly wanted: CardView;
  readonly place: CardPlace | null;
  readonly isPaneOpen: boolean;
};

export const useCardState = (): CardState => {
  const isPaneOpen = useIsPaneOpen();
  const place = useCardPlace();
  const mic = useAppStore((state) => state.voiceMic);
  const isListeningOn = useAppStore((state) => state.voiceListening !== null);
  const isDictating = useAppStore((state) => state.voiceDictation !== null);
  const heard = useAppStore((state) => state.voiceHeard);
  const plan = useAppStore((state) => planHereOf({ state }));
  const dismissedKey = useAppStore((state) => state.voiceCardDismissedKey);
  const note = useAppStore((state) => state.voiceListenNote);
  const noticeDismissedKey = useAppStore((state) => state.voiceNoticeDismissedKey);
  const heardTurn = useAppStore((state): VoiceTurnEntry | null => {
    const { voiceHeard } = state;
    const turn =
      voiceHeard === null ? undefined : state.voiceTurns[heardTurnIdOf({ heard: voiceHeard })];
    return turn !== undefined && isTurnHere({ state, turnId: turn.id }) ? turn : null;
  });
  const choiceTurn = useAppStore((state): VoiceTurnEntry | null => {
    const id = openChoiceTurnIdOf({ state });
    return id === null ? null : (state.voiceTurns[id] ?? null);
  });
  const spoken = useAppStore((state) => state.voiceSpoken.at(-1) ?? null);
  const wanted = useMemo(
    () =>
      isDictating
        ? (noticeCardOf({ mic, note, dismissedKey: noticeDismissedKey }) ?? NONE)
        : cardViewOf({
            mic,
            isListeningOn,
            heard,
            plan,
            heardTurn,
            choiceTurn,
            spoken,
            dismissedKey,
            note,
            noticeDismissedKey,
          }),
    [
      isDictating,
      mic,
      isListeningOn,
      heard,
      plan,
      heardTurn,
      choiceTurn,
      spoken,
      dismissedKey,
      note,
      noticeDismissedKey,
    ],
  );
  const view = isPaneOpen || place === null ? NONE : wanted;
  return { view, wanted, place, isPaneOpen };
};
