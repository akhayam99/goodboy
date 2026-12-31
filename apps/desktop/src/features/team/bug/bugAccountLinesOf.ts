import type { BugAccount } from './bugLookTypes';

type Params = { readonly account: BugAccount };

type BugAccountLine = {
  readonly label: string;
  readonly text: string;
};

export const bugAccountLinesOf = ({
  account: { happens, expected, when, repeat, names },
}: Params): ReadonlyArray<BugAccountLine> =>
  [
    { label: 'What happens', text: happens },
    { label: 'What should happen', text: expected },
    { label: 'When', text: when },
    { label: 'How to repeat it', text: repeat },
    { label: 'Names to look for', text: names.join(', ') },
  ].filter(({ text }) => text !== '');
