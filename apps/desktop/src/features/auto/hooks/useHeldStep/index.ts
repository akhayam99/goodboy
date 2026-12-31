import { useEffect, useState } from 'react';
import type { BrowserStep } from '@goodboy/types';
import type { BrowserLend, BrowserStepNow } from '../../../../store/slices/browser-lend/types';

const HOLD_MS = 2000;

type Params = {
  readonly lend: BrowserLend | null;
  readonly steps: ReadonlyArray<BrowserStep>;
};

type Held = Readonly<{ tabId: string; now: BrowserStepNow }>;

export const useHeldStep = ({ lend, steps }: Params): BrowserLend | null => {
  const [held, setHeld] = useState<Held | null>(null);
  const tabId = lend?.tabId ?? null;
  const now = lend?.now ?? null;

  useEffect(() => {
    if (tabId !== null && now !== null) {
      setHeld({ tabId, now });
      return undefined;
    }
    const timer = setTimeout(() => setHeld(null), HOLD_MS);
    return () => clearTimeout(timer);
  }, [tabId, now]);

  if (lend === null || now !== null || lend.ask !== null || held?.tabId !== tabId) {
    return lend;
  }
  const isKept = steps.some((step) => step.stepId === held.now.stepId);
  return isKept ? lend : { ...lend, now: held.now };
};
