import { useEffect } from 'react';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { isMainWindow } from '../../../../workspace/window';
import { applyChipInput } from '../../applyChipInput';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import { callOfferOf, type CallOffer } from '../../callOfferOf';
import { useCallOfferStore, type ActiveOffer } from '../../callOfferStore';
import { useCallPresenceStore } from '../../callPresenceStore';
import { isOfferedCallOver } from '../../isOfferedCallOver';
import { OFFER_SHOWN_MS } from '../../offerShownMs';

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
  const isOwnedByCalendar =
    chip.kind === 'in-call' && chip.call.link !== null && now < chip.call.end;
  if (chip.kind !== 'hidden' && chip.call.id === active.callId && !isOwnedByCalendar) {
    const held = useCallQuietStore.getState().endQuiet({ eventId: chip.call.id });
    applyChipInput({ input: { kind: 'ended', call: chip.call, held }, now });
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
  const offeredCallId = useCallChipStore((state) =>
    state.state.kind === 'offered' ? state.state.call.id : null,
  );
  const offeredAt = useCallChipStore((state) =>
    state.state.kind === 'offered' ? state.state.offeredAt : null,
  );

  useEffect(() => {
    if (!isMainWindow() || offeredCallId === null || offeredAt === null) {
      return;
    }
    const timer = setTimeout(
      () => {
        applyChipInput({ input: { kind: 'lapsed', callId: offeredCallId }, now: Date.now() });
      },
      Math.max(0, offeredAt + OFFER_SHOWN_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [offeredCallId, offeredAt]);

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    const now = Date.now();
    const { active, handled, silencedUntil } = useCallOfferStore.getState();
    if (active !== null && isOfferedCallOver({ active, snapshot })) {
      endOffer({ active, now });
    }
    const offer = callOfferOf({
      snapshot,
      calls,
      handled,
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
