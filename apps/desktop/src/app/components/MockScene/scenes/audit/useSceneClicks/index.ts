import { useEffect } from 'react';
import { holdSceneClicks } from './holdSceneClicks';

const MISSES_BEFORE_REST = 10;

type LabelMatch = 'prefix' | 'contains';

type MatchParams = {
  readonly text: string;
  readonly label: string;
  readonly match: LabelMatch;
};

const matchesLabel = ({ text, label, match }: MatchParams): boolean => {
  switch (match) {
    case 'prefix':
      return text.trim().startsWith(label);
    case 'contains':
      return text.includes(label);
    default: {
      const exhaustive: never = match;
      return exhaustive;
    }
  }
};

type Params = {
  readonly isReady: boolean;
  readonly labels: ReadonlyArray<string>;
  readonly selector: string;
  readonly match: LabelMatch;
  readonly intervalMs: number;
};

export const useSceneClicks = ({ isReady, labels, selector, match, intervalMs }: Params): void => {
  useEffect(() => {
    if (!isReady || labels.length === 0) {
      return;
    }
    let index = 0;
    let misses = 0;
    const release = holdSceneClicks();
    const interval = window.setInterval(() => {
      const label = labels[index];
      if (label === undefined) {
        return;
      }
      const target = [...window.document.querySelectorAll(selector)].find((candidate) =>
        [candidate.textContent ?? '', candidate.getAttribute('aria-label') ?? ''].some((text) =>
          matchesLabel({ text, label, match }),
        ),
      );
      if (!(target instanceof HTMLElement)) {
        misses += 1;
        if (misses === MISSES_BEFORE_REST) {
          release();
        }
        return;
      }
      misses = 0;
      target.click();
      index += 1;
      if (index === labels.length) {
        window.clearInterval(interval);
        release();
      }
    }, intervalMs);
    return () => {
      window.clearInterval(interval);
      release();
    };
  }, [intervalMs, isReady, labels, match, selector]);
};
