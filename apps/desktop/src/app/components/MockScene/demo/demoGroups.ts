import { SETUP_TITLE } from '../../../../features/onboarding/setupTitle';

export type DemoGroup = {
  readonly id: string;
  readonly title: string;
  readonly tick: string;
  readonly line: string;
};

export const DEMO_GROUPS = {
  setup: {
    id: 'setup',
    tick: 'Set up',
    title: SETUP_TITLE,
    line: 'Pick an agent and your code, connect Linear and start',
  },
  run: {
    id: 'run',
    tick: 'Run',
    title: 'Run the work',
    line: 'Answer one question, change the plan and approve it',
  },
  ship: {
    id: 'ship',
    tick: 'Ship',
    title: 'Review and ship',
    line: 'Comment on a line, apply the fix, merge it and clean up',
  },
} as const satisfies Readonly<Record<string, DemoGroup>>;
