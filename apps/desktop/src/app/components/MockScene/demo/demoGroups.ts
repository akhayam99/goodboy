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
    title: 'Set up Goodboy',
    line: 'Sign in your agents, create a workspace and connect Linear',
  },
  bring: {
    id: 'bring',
    tick: 'Hand off',
    title: 'Hand off the work',
    line: 'Start from an issue and hand it to your agents',
  },
  direction: {
    id: 'direction',
    tick: 'Decide',
    title: 'Set the direction',
    line: 'Answer the decision that blocks work',
  },
  guide: {
    id: 'guide',
    tick: 'Steer',
    title: 'Guide the work',
    line: 'Improve one plan before agents implement it',
  },
  ship: {
    id: 'ship',
    tick: 'Ship',
    title: 'Review and ship',
    line: "Accept a reviewer's requested change and publish it",
  },
} as const satisfies Readonly<Record<string, DemoGroup>>;
