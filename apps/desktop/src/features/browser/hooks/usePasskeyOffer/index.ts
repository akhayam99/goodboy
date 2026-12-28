import { useState } from 'react';
import { passkeyOfferPref } from '../../passkeyOfferPref';
import type { BrowserPasskeyOffer } from '../../types';

type Params = {
  readonly offer: BrowserPasskeyOffer | null;
};

export type PasskeyOfferLine = {
  readonly isShown: boolean;
  readonly dismiss: () => void;
};

export const usePasskeyOffer = ({ offer }: Params): PasskeyOfferLine => {
  const [, setDismissals] = useState(0);
  return {
    isShown: offer !== null && !passkeyOfferPref.read().includes(offer.site),
    dismiss: () => {
      if (offer === null) {
        return;
      }
      const others = passkeyOfferPref.read().filter((site) => site !== offer.site);
      passkeyOfferPref.write({ sites: [...others, offer.site] });
      setDismissals((count) => count + 1);
    },
  };
};
