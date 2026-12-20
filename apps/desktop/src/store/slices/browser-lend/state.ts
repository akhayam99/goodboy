import type { SessionId } from '@goodboy/types';
import type { BrowserLend } from './types';

export type BrowserLendsState = {
  readonly browserLends: Readonly<Record<SessionId, Readonly<Record<string, BrowserLend>>>>;
};

export const browserLendsInitialState: BrowserLendsState = {
  browserLends: {},
};
