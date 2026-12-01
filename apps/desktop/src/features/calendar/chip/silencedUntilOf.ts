import type { ActiveOffer } from './callOfferStore';
import type { ChipCall } from './callChipTypes';

export const BROWSER_SILENCE_MS = 30 * 60_000;

type Params = {
  readonly active: ActiveOffer | null;
  readonly call: ChipCall;
  readonly at: number;
  readonly silencedUntil: number;
};

export const silencedUntilOf = ({ active, call, at, silencedUntil }: Params): number => {
  const isFalseBrowserOffer =
    active !== null && active.callId === call.id && active.kind === 'browser' && call.link === null;
  if (!isFalseBrowserOffer) {
    return silencedUntil;
  }
  return Math.max(silencedUntil, at + BROWSER_SILENCE_MS);
};
