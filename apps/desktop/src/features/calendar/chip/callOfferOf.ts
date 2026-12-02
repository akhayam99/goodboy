import type { CallPresenceFamily, CallPresenceSnapshot } from '@goodboy/types';
import { adhocCallOf } from './adhocCallOf';
import type { ActiveOffer } from './callOfferStore';
import type { ChipCall, ChipState } from './callChipTypes';
import { isCallOfFamily } from './isCallOfFamily';
import { liveCallOf } from './liveCallOf';
import { offerKeyOf } from './offerKeyOf';

type Params = {
  readonly snapshot: CallPresenceSnapshot | null;
  readonly calls: ReadonlyArray<ChipCall>;
  readonly handled: ReadonlyArray<string>;
  readonly silencedUntil: number;
  readonly chip: ChipState;
  readonly canOffer: boolean;
  readonly now: number;
};

type FamilyParams = Pick<Params, 'calls' | 'chip' | 'silencedUntil' | 'now'> & {
  readonly family: CallPresenceFamily;
};

export type CallOffer = Readonly<{
  call: ChipCall;
  app: string;
  active: ActiveOffer;
}>;

type HeldParams = {
  readonly chip: ChipState;
  readonly call: ChipCall;
};

const isHeldFor = ({ chip, call }: HeldParams): boolean => {
  if (chip.kind === 'hidden' || chip.call.id !== call.id) {
    return false;
  }
  if (chip.kind === 'in-call') {
    return chip.call.link === null || chip.isOfferAnswered === true;
  }
  return chip.kind === 'after' || chip.kind === 'offered';
};

const offerOfFamily = ({
  family,
  calls,
  chip,
  silencedUntil,
  now,
}: FamilyParams): CallOffer | null => {
  const event = liveCallOf({
    calls: calls.filter((call) => isCallOfFamily({ call, family })),
    now,
  });
  const isSilenced = event === null && family.kind === 'browser' && now < silencedUntil;
  if (isSilenced) {
    return null;
  }
  const call = event ?? adhocCallOf({ family });
  if (isHeldFor({ chip, call })) {
    return null;
  }
  return {
    call,
    app: family.label,
    active: {
      callId: call.id,
      family: family.family,
      kind: family.kind,
      episodeKey: offerKeyOf({ family }),
    },
  };
};

export const callOfferOf = ({
  snapshot,
  calls,
  handled,
  silencedUntil,
  chip,
  canOffer,
  now,
}: Params): CallOffer | null => {
  if (!canOffer || snapshot === null || !snapshot.isWatching) {
    return null;
  }
  const fresh = snapshot.families
    .filter((family) => family.phase === 'present' && !handled.includes(offerKeyOf({ family })))
    .sort((left, right) => right.startedAtMs - left.startedAtMs);
  for (const family of fresh) {
    const offer = offerOfFamily({ family, calls, chip, silencedUntil, now });
    if (offer !== null) {
      return offer;
    }
  }
  return null;
};
