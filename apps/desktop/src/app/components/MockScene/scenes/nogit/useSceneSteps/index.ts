import { useEffect } from 'react';

type FindParams = {
  readonly label: string;
};

const buttonFor = ({ label }: FindParams): HTMLButtonElement | null =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (button) =>
      !button.disabled &&
      (button.getAttribute('aria-label') === label || button.textContent?.trim() === label),
  ) ?? null;

const DRIVE_EVERY_MS = 120;
const DRIVE_TRIES = 60;

type Params = {
  readonly isReady: boolean;
  readonly labels: ReadonlyArray<string>;
};

export const useSceneSteps = ({ isReady, labels }: Params): void => {
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const steps = [...labels];
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      const label = steps[0];
      if (label === undefined || tries > DRIVE_TRIES) {
        window.clearInterval(timer);
        return;
      }
      const button = buttonFor({ label });
      if (button === null) {
        return;
      }
      button.click();
      steps.shift();
    }, DRIVE_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [isReady, labels]);
};
