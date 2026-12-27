import { useEffect } from 'react';

type Params = {
  readonly isReady: boolean;
  readonly text: string | null;
};

const FRAME = 'section[aria-label^="Connect "]';
const POLL_MS = 60;

export const useScenePaste = ({ isReady, text }: Params): void => {
  useEffect(() => {
    if (!isReady || text === null) {
      return;
    }
    const timer = window.setInterval(() => {
      const frame = document.querySelector(FRAME);
      if (frame === null) {
        return;
      }
      window.clearInterval(timer);
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
      frame.dispatchEvent(event);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [isReady, text]);
};
