import { useEffect, useRef, type RefObject } from 'react';

type Params = {
  readonly columnRef: RefObject<HTMLElement | null>;
};

export type LastControl = {
  readonly control: HTMLElement;
  readonly isInColumn: boolean;
};

const CONTROL = 'button, input, textarea, [tabindex]';

export const useLastControl = ({ columnRef }: Params): RefObject<LastControl | null> => {
  const lastRef = useRef<LastControl | null>(null);

  useEffect(() => {
    const note = ({ target }: Event): void => {
      const control = target instanceof Element ? target.closest<HTMLElement>(CONTROL) : null;
      lastRef.current =
        control === null
          ? null
          : { control, isInColumn: columnRef.current?.contains(control) === true };
    };
    document.addEventListener('focusin', note, true);
    document.addEventListener('click', note, true);
    return () => {
      document.removeEventListener('focusin', note, true);
      document.removeEventListener('click', note, true);
    };
  }, [columnRef]);

  return lastRef;
};
