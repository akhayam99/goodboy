import type { DemoStep } from './demoStep';
import { DEMO_STEPS_ENV } from './demoStepsEnv';

export const demoSteps = (): ReadonlyArray<DemoStep> => {
  const saved = process.env[DEMO_STEPS_ENV];
  if (saved === undefined) {
    throw new Error('the demo steps were not loaded: globalSetup did not run');
  }
  const steps: ReadonlyArray<DemoStep> = JSON.parse(saved);
  if (steps.length === 0) {
    throw new Error('the demo has no steps');
  }
  return steps;
};
