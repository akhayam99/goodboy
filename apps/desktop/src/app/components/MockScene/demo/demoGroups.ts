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
