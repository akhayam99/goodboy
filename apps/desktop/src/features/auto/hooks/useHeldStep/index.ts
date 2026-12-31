import { useEffect, useState } from 'react';
import type { BrowserStep } from '@goodboy/types';
import type { BrowserLend, BrowserStepNow } from '../../../../store/slices/browser-lend/types';

const HOLD_MS = 2000;

type Params = {
  readonly lend: BrowserLend | null;
  readonly steps: ReadonlyArray<BrowserStep>;
};

type Held = Readonly<{ tabId: string; generation: number; now: BrowserStepNow }>;

export const useHeldStep = ({ lend, steps }: Params): BrowserLend | null => {
  const [held, setHeld] = useState<Held | null>(null);
  const tabId = lend?.tabId ?? null;
  const generation = lend?.generation ?? null;
  const now = lend?.now ?? null;

  useEffect(() => {
    if (tabId !== null && generation !== null && now !== null) {
      setHeld({ tabId, generation, now });
      return undefined;
    }
    const timer = setTimeout(() => setHeld(null), HOLD_MS);
    return () => clearTimeout(timer);
  }, [tabId, generation, now]);

  if (lend === null || now !== null || lend.ask !== null || held === null) {
    return lend;
  }
  if (held.tabId !== tabId || held.generation !== generation) {
    return lend;
  }
  const isKept = steps.some((step) => step.stepId === held.now.stepId);
  return isKept ? lend : { ...lend, now: held.now };
};
