import { useEffect, useState } from 'react';
import { LeadSite } from '../../../../../../features/auto/decisions/LeadSite';
import { BROWSER_START_CARDS, seedBrowserStart, type BrowserStartState } from './browserStartSeed';

const NARROW = 420;
const WIDE = 720;

type Props = {
  readonly state: BrowserStartState;
  readonly isWide?: boolean;
  readonly isBriefOpen?: boolean;
};

export const BrowserStartScene = ({ state, isWide = false, isBriefOpen = false }: Props) => {
  const card = BROWSER_START_CARDS[state];
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedBrowserStart({ card });
    setIsReady(true);
  }, [card]);
  useEffect(() => {
    if (isReady && isBriefOpen) {
      document.querySelector<HTMLElement>('[data-shot] [aria-expanded="false"]')?.click();
    }
  }, [isReady, isBriefOpen]);
  if (!isReady || card.action.browser === null) {
    return null;
  }
  return (
    <div
      data-shot
      style={{ width: isWide ? WIDE : NARROW }}
      className="bg-background text-foreground"
    >
      <div className="p-4">
        <LeadSite
          id="site"
          sessionId={card.sessionId}
          action={card.action}
          ask={card.action.browser}
        />
      </div>
    </div>
  );
};
