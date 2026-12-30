import { useEffect } from 'react';

type Params = {
  readonly isReady: boolean;
  readonly words: string | null;
};

const LOOK_EVERY_MS = 100;

export const useSceneSearch = ({ isReady, words }: Params): void => {
  useEffect(() => {
    if (!isReady || words === null) {
      return;
    }
    const timer = window.setInterval(() => {
      const field = document.querySelector('input[aria-label^="Search mail"]');
      if (!(field instanceof HTMLInputElement)) {
        return;
      }
      window.clearInterval(timer);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, words);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }, LOOK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [isReady, words]);
};
