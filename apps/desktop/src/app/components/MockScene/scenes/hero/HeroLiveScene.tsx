import { useEffect, useState } from 'react';
import { SessionWorkspace } from '../../../../../features/session/components/SessionWorkspace';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { ShellFrame } from '../shellChrome';
import { seedHeroLive } from './heroLiveSeed';
import { HERO_SESSION_ID } from './heroSeed';

const HIDDEN_SECTIONS =
  '[&_[data-overview-section=needs-you]]:hidden [&_[data-overview-section=next]]:hidden';

const SCROLL_DELAY_MS = 1200;
const HEADING_GAP_PX = 8;

type ScrollerParams = {
  readonly element: Element;
};

const scrollerOf = ({ element }: ScrollerParams): Element | null => {
  let node = element.parentElement;
  while (node !== null) {
    if (getComputedStyle(node).overflowY === 'auto') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
};

export const HeroLiveScene = () => {
  const [isReady, setIsReady] = useState(false);
  const session = useAppStore((state) => sessionById(state.sessions, HERO_SESSION_ID) ?? null);
  useEffect(() => {
    seedHeroLive();
    setIsReady(true);
  }, []);
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const timer = window.setTimeout(() => {
      const section = document.querySelector('[data-central-column] [aria-label="Projects"]');
      const heading = section?.firstElementChild;
      if (section == null || heading == null) {
        return;
      }
      section.scrollIntoView({ block: 'start' });
      const scroller = scrollerOf({ element: section });
      scroller?.scrollBy({ top: heading.getBoundingClientRect().height + HEADING_GAP_PX });
    }, SCROLL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isReady]);
  if (!isReady || session === null) {
    return null;
  }
  return (
    <ShellFrame
      session={session}
      hasOwnTrail
      main={
        <div className={`relative h-full w-full ${HIDDEN_SECTIONS}`}>
          <SessionWorkspace session={session} />
        </div>
      }
    />
  );
};
