import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SessionWorkspace } from '../../../../../features/session/components/SessionWorkspace';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { ShellFrame } from '../shellChrome';
import { HeroCheckoutPage } from './HeroCheckoutPage';
import { seedHeroBrowser } from './heroBrowserSeed';
import { HERO_SESSION_ID } from './heroSeed';
import { useProjectsInBand } from './useProjectsInBand';

const POLL_MS = 100;
const PICK_NOTE = 'Show the pending refund badge next to the total';

const STAND_IN = '[data-browser-stand-in]';
const PICK_TOGGLE = '[aria-label="Browser"] button[aria-label="Select an element"]';
const NOTE_FIELD = '[data-browser-pick-composer] textarea';

type TypeParams = {
  readonly field: HTMLTextAreaElement;
  readonly text: string;
};

const typeInto = ({ field, text }: TypeParams): void => {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  setter?.call(field, text);
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

export const HeroBrowserScene = () => {
  const [isReady, setIsReady] = useState(false);
  const [pageHost, setPageHost] = useState<Element | null>(null);
  const session = useAppStore((state) => sessionById(state.sessions, HERO_SESSION_ID) ?? null);
  useEffect(() => {
    seedHeroBrowser();
    setIsReady(true);
  }, []);
  useProjectsInBand({ isReady });
  useEffect(() => {
    if (!isReady) {
      return;
    }
    let isTyped = false;
    const timer = window.setInterval(() => {
      const standIn = document.querySelector(STAND_IN);
      if (standIn !== null && pageHost !== standIn) {
        for (const child of Array.from(standIn.children)) {
          if (child instanceof HTMLElement) {
            child.style.display = 'none';
          }
        }
        setPageHost(standIn);
      }
      const toggle = document.querySelector<HTMLButtonElement>(PICK_TOGGLE);
      if (toggle !== null && !toggle.disabled && toggle.getAttribute('aria-pressed') === 'false') {
        toggle.click();
      }
      const field = document.querySelector<HTMLTextAreaElement>(NOTE_FIELD);
      if (field !== null && !isTyped && field.value !== PICK_NOTE) {
        typeInto({ field, text: PICK_NOTE });
        isTyped = true;
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [isReady, pageHost]);
  if (!isReady || session === null) {
    return null;
  }
  return (
    <>
      <ShellFrame
        session={session}
        hasOwnTrail
        main={
          <div className="relative h-full w-full">
            <SessionWorkspace session={session} />
          </div>
        }
      />
      {pageHost === null ? null : createPortal(<HeroCheckoutPage />, pageHost)}
    </>
  );
};
