import { useEffect, type ReactNode } from 'react';

const POLL_MS = 100;

type Props = {
  readonly name: string | RegExp;
  readonly children: ReactNode;
};

type NamedParams = {
  readonly button: HTMLButtonElement;
  readonly name: string | RegExp;
};

const isNamed = ({ button, name }: NamedParams): boolean =>
  [button.getAttribute('aria-label'), button.textContent].some(
    (label) => label !== null && (typeof name === 'string' ? label === name : name.test(label)),
  );

export const PressWhenReady = ({ name, children }: Props) => {
  useEffect(() => {
    const timer = setInterval(() => {
      const target = Array.from(document.querySelectorAll('button')).find((button) =>
        isNamed({ button, name }),
      );
      if (target === undefined) {
        return;
      }
      clearInterval(timer);
      target.click();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [name]);
  return <>{children}</>;
};
