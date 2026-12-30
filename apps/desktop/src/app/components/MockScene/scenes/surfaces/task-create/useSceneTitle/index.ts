import { useEffect } from 'react';

type Params = {
  readonly isReady: boolean;
  readonly title: string;
};

const POLL_MS = 60;

export const useSceneTitle = ({ isReady, title }: Params): void => {
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const timer = window.setInterval(() => {
      const field = document.querySelector('textarea');
      if (field === null) {
        return;
      }
      window.clearInterval(timer);
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(
        field,
        title,
      );
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [isReady, title]);
};
