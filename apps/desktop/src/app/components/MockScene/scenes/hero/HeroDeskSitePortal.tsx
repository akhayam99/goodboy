import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { HeroDeskSite } from './HeroDeskSite';

const VIEW_SELECTOR = '[data-browser-view]';
const LOOK_MS = 200;

export const HeroDeskSitePortal = () => {
  const [view, setView] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const look = window.setInterval(() => {
      const found = document.querySelector<HTMLElement>(VIEW_SELECTOR);
      if (found !== null) {
        setView(found);
        window.clearInterval(look);
      }
    }, LOOK_MS);
    return () => window.clearInterval(look);
  }, []);
  if (view === null) {
    return null;
  }
  return createPortal(<HeroDeskSite />, view);
};
