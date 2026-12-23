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
  readonly answered: ReadonlyArray<string>;
  readonly silencedUntil: number;
  readonly chip: ChipState;
  readonly canOffer: boolean;
  readonly now: number;
};

type FamilyParams = Pick<Params, 'calls' | 'chip' | 'answered' | 'silencedUntil' | 'now'> & {
  readonly family: CallPresenceFamily;
};

export type CallOffer = Readonly<{
  call: ChipCall;
  app: string;
  active: ActiveOffer;
}>;

type HeldParams = {
  readonly chip: ChipState;
  readonly answered: ReadonlyArray<string>;
  readonly call: ChipCall;
};

const isHeldFor = ({ chip, answered, call }: HeldParams): boolean => {
  if (answered.includes(call.id)) {
    return true;
  }
  return chip.kind === 'offered' && chip.call.id === call.id && chip.app !== null;
};

const offerOfFamily = ({
  family,
  calls,
  chip,
  answered,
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
  if (isHeldFor({ chip, answered, call })) {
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
  answered,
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
    const offer = offerOfFamily({ family, calls, chip, answered, silencedUntil, now });
    if (offer !== null) {
      return offer;
    }
  }
  return null;
};
