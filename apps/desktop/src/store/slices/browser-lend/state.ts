import type { SessionId } from '@goodboy/types';
import type { BrowserLend, BrowserStart } from './types';

export type BrowserLendsState = {
  readonly browserLends: Readonly<Record<SessionId, Readonly<Record<string, BrowserLend>>>>;
  readonly browserStarts: Readonly<Record<SessionId, BrowserStart>>;
};

export const browserLendsInitialState: BrowserLendsState = {
  browserLends: {},
  browserStarts: {},
};
