import type { AgentId, BrowserStep } from '@goodboy/types';

export type BrowserStepsState = {
  readonly browserSteps: Readonly<Record<AgentId, ReadonlyArray<BrowserStep>>>;
};

export const browserStepsInitialState: BrowserStepsState = {
  browserSteps: {},
};
