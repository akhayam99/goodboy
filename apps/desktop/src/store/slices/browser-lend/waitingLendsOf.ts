import type { BrowserLend } from './types';

type Params = {
  readonly lends: Readonly<Record<string, BrowserLend>> | undefined;
};

const NO_LENDS: ReadonlyArray<BrowserLend> = [];

type LendParams = {
  readonly lend: BrowserLend;
};

const askedAtOf = ({ lend }: LendParams): number => lend.ask?.askedAt ?? Number.POSITIVE_INFINITY;

export const waitingLendsOf = ({ lends }: Params): ReadonlyArray<BrowserLend> => {
  if (lends === undefined) {
    return NO_LENDS;
  }
  return Object.values(lends)
    .filter((lend) => lend.canAct && (lend.ask !== null || lend.isAtSignIn))
    .sort((left, right) => {
      const first = askedAtOf({ lend: left });
      const second = askedAtOf({ lend: right });
      return first === second ? 0 : first - second;
    });
};
