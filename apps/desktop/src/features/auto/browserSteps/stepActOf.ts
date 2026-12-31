import type { BrowserStepFacts } from '@goodboy/types';
import { originTextOf } from '../../browser/lendWords';
import { cutInMiddleOf } from './cutInMiddleOf';
import { stepNameOf } from './stepNameOf';

export type StepForm = 'base' | 'present' | 'past';

export type StepAct = Pick<BrowserStepFacts, 'what' | 'label' | 'option' | 'files'> & {
  readonly site?: string;
};

type Params = {
  readonly act: StepAct;
  readonly form: StepForm;
  readonly isWhole: boolean;
};

type Verb = Readonly<Record<StepForm, string>>;

const VERBS = {
  open: { base: 'start on', present: 'starting on', past: 'started on' },
  follow: { base: 'open', present: 'opening', past: 'opened' },
  click: { base: 'press', present: 'pressing', past: 'pressed' },
  type: { base: 'type in', present: 'typing in', past: 'typed in' },
  empty: { base: 'empty', present: 'emptying', past: 'emptied' },
  choose: { base: 'pick', present: 'picking', past: 'picked' },
  enter: { base: 'press Enter in', present: 'pressing Enter in', past: 'pressed Enter in' },
  scroll: { base: 'scroll', present: 'scrolling', past: 'scrolled' },
  read: { base: 'read', present: 'reading', past: 'read' },
  attach: { base: 'attach', present: 'uploading', past: 'attached' },
} as const satisfies Readonly<Record<BrowserStepFacts['what'], Verb>>;

const objectOf = ({ act, isWhole }: Omit<Params, 'form'>): string => {
  const full = stepNameOf({ what: act.what, label: act.label });
  const name = isWhole ? full : cutInMiddleOf({ text: full });
  switch (act.what) {
    case 'open':
      return originTextOf({ origin: act.site ?? '' });
    case 'follow':
    case 'click':
    case 'type':
    case 'empty':
    case 'enter':
      return name;
    case 'choose': {
      const option = (act.option ?? '').trim();
      const picked = option === '' ? 'an option' : option;
      return `${isWhole ? picked : cutInMiddleOf({ text: picked })} in ${name}`;
    }
    case 'scroll':
      return act.option ?? 'the page';
    case 'read':
      return 'the page';
    case 'attach':
      return `${act.files.length} ${act.files.length === 1 ? 'file' : 'files'} to ${name}`;
    default: {
      const exhaustive: never = act.what;
      return exhaustive;
    }
  }
};

export const stepActOf = ({ act, form, isWhole }: Params): string =>
  `${VERBS[act.what][form]} ${objectOf({ act, isWhole })}`;
