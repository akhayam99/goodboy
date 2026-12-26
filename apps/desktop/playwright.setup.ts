import { DEMO_STEPS_ENV } from './e2e/support/demoStepsEnv';
import { loadDemoSteps } from './e2e/support/loadDemoSteps';

const globalSetup = async (): Promise<void> => {
  process.env[DEMO_STEPS_ENV] = JSON.stringify(await loadDemoSteps());
};

export default globalSetup;
