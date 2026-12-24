import { useEffect } from 'react';

type Params = {
  readonly isReady: boolean;
  readonly selector: string | null;
  readonly intervalMs: number;
};

export const useSceneFocus = ({ isReady, selector, intervalMs }: Params): void => {
  useEffect(() => {
    if (!isReady || selector === null) {
      return;
    }
    const interval = window.setInterval(() => {
      const target = window.document.querySelector(selector);
      if (!(target instanceof HTMLElement)) {
        return;
      }
      target.focus();
      window.clearInterval(interval);
    }, intervalMs);
    return () => window.clearInterval(interval);
  }, [intervalMs, isReady, selector]);
};
