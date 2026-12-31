import type { BrowserStep, BrowserStepWhat } from '@goodboy/types';
import { cutInMiddleOf } from './cutInMiddleOf';
import { stepNameOf } from './stepNameOf';

type Params = {
  readonly steps: ReadonlyArray<BrowserStep>;
};

const WRITES: ReadonlySet<BrowserStepWhat> = new Set(['type', 'empty', 'choose', 'attach']);

export const savesTextOf = ({ steps }: Params): string | null => {
  const done = steps.filter((step) => step.outcome === 'done');
  const names = [
    ...new Set(
      done
        .filter((step) => step.isSave)
        .map(({ what, label }) => (what === 'enter' ? 'Enter' : stepNameOf({ what, label }))),
    ),
  ];
  const [first] = names;
  if (first !== undefined) {
    const more = names.length > 1 ? ` and ${names.length - 1} more` : '';
    return `pressed ${cutInMiddleOf({ text: first })}${more}`;
  }
  return done.some((step) => WRITES.has(step.what)) ? 'no save pressed' : null;
};
