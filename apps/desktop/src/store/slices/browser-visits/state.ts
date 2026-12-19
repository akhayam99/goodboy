import type { SessionId } from '@goodboy/types';
import { browserLendsInitialState, type BrowserLendsState } from '../browser-lend/state';
import type { BrowserVisit } from './types';

export type BrowserVisitsState = BrowserLendsState & {
  readonly browserVisits: Readonly<Record<SessionId, ReadonlyArray<BrowserVisit>>>;
};

export const browserVisitsInitialState: BrowserVisitsState = {
  browserVisits: {},
  ...browserLendsInitialState,
};
