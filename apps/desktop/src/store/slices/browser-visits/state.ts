import type { SessionId } from '@goodboy/types';
import { browserLendsInitialState, type BrowserLendsState } from '../browser-lend/state';
import { browserStepsInitialState, type BrowserStepsState } from '../browser-steps/state';
import type { BrowserVisit } from './types';

export type BrowserVisitsState = BrowserLendsState &
  BrowserStepsState & {
    readonly browserVisits: Readonly<Record<SessionId, ReadonlyArray<BrowserVisit>>>;
  };

export const browserVisitsInitialState: BrowserVisitsState = {
  browserVisits: {},
  ...browserLendsInitialState,
  ...browserStepsInitialState,
};
