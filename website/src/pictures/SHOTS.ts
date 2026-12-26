type Size = {
  readonly width: number;
  readonly height: number;
};

export type ShotData = Size & {
  readonly alt: string;
  readonly isPhoneOnly?: true;
  readonly phone?: Size;
};

export const SHOTS = {
  hero: {
    width: 2560,
    height: 1600,
    phone: { width: 800, height: 1270 },
    alt: 'A Goodboy session with an Implementer and a Scout working on the same task',
  },
  start: {
    width: 2080,
    height: 1034,
    phone: { width: 800, height: 1208 },
    alt: 'A Linear issue open in Goodboy, with the Start button',
  },
  plan: {
    width: 2080,
    height: 1272,
    phone: { width: 800, height: 1270 },
    alt: 'The Lead asks to approve a plan with four steps',
  },
  run: {
    width: 2080,
    height: 1188,
    phone: { width: 800, height: 1148 },
    alt: 'An Implementer and a Scout at work, with a Tester waiting for the build',
  },
  fix: {
    width: 2080,
    height: 1176,
    phone: { width: 800, height: 934 },
    alt: 'A comment on a line of the change, with the fix ready to apply under it',
  },
  board: {
    width: 2080,
    height: 1320,
    phone: { width: 800, height: 1002 },
    alt: 'The board with open, running, in review and done tasks',
  },
  models: {
    width: 2080,
    height: 1276,
    alt: 'Heavy, standard and light models from Claude, Codex, Cursor and Gemini',
  },
  meeting: {
    width: 2080,
    height: 1292,
    phone: { width: 800, height: 1490 },
    alt: 'A week in the calendar beside the report of a call',
  },
  browser: {
    width: 2080,
    height: 1756,
    alt: 'A Scout fills in a checkout form in the built-in browser',
  },
  context: {
    width: 2080,
    height: 1462,
    alt: 'The goal and the decisions every agent of a session reads',
  },
  storage: {
    width: 2080,
    height: 1560,
    alt: 'Old worktrees and merged branches that are safe to remove',
  },
  graph: {
    width: 2080,
    height: 1308,
    alt: 'The agents of a run in order, with what each one did',
  },
  spend: {
    width: 2080,
    height: 992,
    alt: 'What Claude cost this month and how much of the limit is left',
  },
  voice: {
    width: 800,
    height: 1174,
    isPhoneOnly: true,
    alt: 'One spoken sentence became three steps, and Goodboy is on the second',
  },
  repos: {
    width: 800,
    height: 972,
    isPhoneOnly: true,
    alt: 'The branches of one session, each with its own pull request',
  },
} as const satisfies Record<string, ShotData>;

export type ShotId = keyof typeof SHOTS;
