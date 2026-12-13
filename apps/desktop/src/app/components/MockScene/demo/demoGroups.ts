export type DemoGroup = {
  readonly id: string;
  readonly title: string;
  readonly tick: string;
  readonly line: string;
  readonly outro: string;
};

export const DEMO_GROUPS = {
  setup: {
    id: 'setup',
    tick: 'Set up',
    title: 'Set up Goodboy',
    line: 'Sign in your agents, create a workspace and connect Linear',
    outro: 'Harborline is set up with Claude, Codex and Linear, and its tasks are listed.',
  },
  bring: {
    id: 'bring',
    tick: 'Hand off',
    title: 'Hand off the work',
    line: 'Start from an issue and hand it to your agents',
    outro: 'HBL-412 is with your agents, and the planner has one question for you.',
  },
  direction: {
    id: 'direction',
    tick: 'Decide',
    title: 'Set the direction',
    line: 'Answer the decision that blocks work',
    outro: 'HBL-412 has a plan. Claude hit its limit and Codex finished it with your decision.',
  },
  guide: {
    id: 'guide',
    tick: 'Steer',
    title: 'Guide the work',
    line: 'Improve one plan before agents implement it',
    outro: 'Plan v2 carries your test. One agent wrote the fix, another checked it.',
  },
  ship: {
    id: 'ship',
    tick: 'Ship',
    title: 'Review and ship',
    line: "Accept a reviewer's requested change and publish it",
    outro: "nadia-p's thread is resolved and the branch is pushed.",
  },
} as const satisfies Readonly<Record<string, DemoGroup>>;
