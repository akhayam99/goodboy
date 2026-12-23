import { useEffect } from 'react';
import { isMainWindow } from '../../../../workspace/window';
import { applyChipInput } from '../../applyChipInput';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import { callOfferOf, type CallOffer } from '../../callOfferOf';
import { useCallOfferStore, type ActiveOffer } from '../../callOfferStore';
import { useCallPresenceStore } from '../../callPresenceStore';
import { isOfferedCallOver } from '../../isOfferedCallOver';

const HANDLED_KEPT = 24;

type Params = {
  readonly canOffer: boolean;
};

type OfferParams = {
  readonly offer: CallOffer;
  readonly now: number;
};

type EndParams = {
  readonly active: ActiveOffer;
  readonly now: number;
};

const endOffer = ({ active, now }: EndParams): void => {
  const chip = useCallChipStore.getState().state;
  if (chip.kind === 'offered' && chip.call.id === active.callId) {
    applyChipInput({ input: { kind: 'ended', call: chip.call }, now });
  }
  useCallOfferStore.setState({ active: null });
};

const showOffer = ({ offer, now }: OfferParams): void => {
  applyChipInput({ input: { kind: 'detected', call: offer.call, app: offer.app }, now });
  const chip = useCallChipStore.getState().state;
  if (chip.kind !== 'offered' || chip.call.id !== offer.call.id) {
    return;
  }
  useCallOfferStore.setState((current) => ({
    active: offer.active,
    handled: [...current.handled, offer.active.episodeKey].slice(-HANDLED_KEPT),
  }));
};

export const useCallOffer = ({ canOffer }: Params): void => {
  const snapshot = useCallPresenceStore((state) => state.snapshot);
  const chipKind = useCallChipStore((state) => state.state.kind);
  const calls = useCallChipTranscribeStore((state) => state.live);

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    const now = Date.now();
    const { active, handled, answered, silencedUntil } = useCallOfferStore.getState();
    if (active !== null && isOfferedCallOver({ active, snapshot })) {
      endOffer({ active, now });
    }
    const offer = callOfferOf({
      snapshot,
      calls,
      handled,
      answered,
      silencedUntil,
      chip: useCallChipStore.getState().state,
      canOffer,
      now,
    });
    if (offer !== null) {
      showOffer({ offer, now });
    }
  }, [snapshot, calls, chipKind, canOffer]);
};
