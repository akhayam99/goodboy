import type { BrowserLend } from '../../../store/slices/browser-lend/types';
import { originTextOf } from '../../browser/lendWords';

type Params = {
  readonly lend: BrowserLend | null;
};

export const heldNewsOf = ({ lend }: Params): string =>
  lend !== null && lend.isAtSignIn
    ? `Needs you to sign in to ${originTextOf({ origin: lend.origin })}`
    : 'Waits for your answer';
