import { useEffect, useState } from 'react';
import { LeadSite } from '../../../../../../features/auto/decisions/LeadSite';
import { BROWSER_START_CARDS, seedBrowserStart, type BrowserStartState } from './browserStartSeed';

const FRAME_WIDTH = 420;

type Props = {
  readonly state: BrowserStartState;
};

export const BrowserStartScene = ({ state }: Props) => {
  const card = BROWSER_START_CARDS[state];
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedBrowserStart({ card });
    setIsReady(true);
  }, [card]);
  if (!isReady || card.action.browser === null) {
    return null;
  }
  return (
    <div data-shot style={{ width: FRAME_WIDTH }} className="bg-background text-foreground">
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
