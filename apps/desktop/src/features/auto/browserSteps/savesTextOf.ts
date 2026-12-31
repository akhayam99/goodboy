import type { BrowserStep, BrowserStepWhat } from '@goodboy/types';
import { cutInMiddleOf } from './cutInMiddleOf';
import { isUnsureStepOf } from './isUnsureStepOf';
import { stepNameOf } from './stepNameOf';

type Params = {
  readonly steps: ReadonlyArray<BrowserStep>;
};

const WRITES: ReadonlySet<BrowserStepWhat> = new Set(['type', 'empty', 'choose', 'attach']);

const namesTextOf = ({ steps }: Params): string | null => {
  const names = [
    ...new Set(
      steps.map(({ what, label }) => (what === 'enter' ? 'Enter' : stepNameOf({ what, label }))),
    ),
  ];
  const [first] = names;
  if (first === undefined) {
    return null;
  }
  const more = names.length > 1 ? ` and ${names.length - 1} more` : '';
  return `${cutInMiddleOf({ text: first })}${more}`;
};

export const savesTextOf = ({ steps }: Params): string | null => {
  const saves = steps.filter((step) => step.isSave);
  const pressed = namesTextOf({ steps: saves.filter((step) => step.outcome === 'done') });
  if (pressed !== null) {
    return `pressed ${pressed}`;
  }
  const unsure = namesTextOf({ steps: saves.filter((step) => isUnsureStepOf({ step })) });
  if (unsure !== null) {
    return `pressed ${unsure} with no answer`;
  }
  const searches = new Set(
    steps.filter((step) => step.what === 'enter' && !step.isSave).map((step) => step.label),
  );
  const hasWritten = steps.some(
    (step) => step.outcome === 'done' && WRITES.has(step.what) && !searches.has(step.label),
  );
  return hasWritten ? 'no save pressed' : null;
};
