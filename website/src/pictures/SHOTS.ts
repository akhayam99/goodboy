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
    height: 1760,
    phone: { width: 800, height: 1132 },
    alt: 'A Goodboy session where agents from five providers work on one task, and a failed test already has its fix on the way',
  },
  start: {
    width: 2080,
    height: 1034,
    phone: { width: 800, height: 682 },
    alt: 'A Linear issue open in Goodboy, with the Start button',
  },
  plan: {
    width: 2080,
    height: 1116,
    phone: { width: 800, height: 756 },
    alt: 'The Lead asks you to approve a plan with three steps',
  },
  run: {
    width: 2080,
    height: 1216,
    phone: { width: 800, height: 818 },
    alt: 'Six agents of one task on their own models: an Implementer started two of them, and a Debugger fixes the test that failed',
  },
  fix: {
    width: 2080,
    height: 1310,
    phone: { width: 800, height: 734 },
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
    height: 1286,
    phone: { width: 800, height: 706 },
    alt: 'Heavy, standard and light models from six providers, with the ones that are off below them',
  },
  order: {
    width: 2080,
    height: 1650,
    phone: { width: 800, height: 1012 },
    alt: 'Eight providers in order, with the first one at its limit',
  },
  meeting: {
    width: 2080,
    height: 1368,
    phone: { width: 800, height: 1424 },
    alt: 'A week in the calendar beside the report of a call',
  },
  browser: {
    width: 2080,
    height: 1988,
    phone: { width: 800, height: 1392 },
    alt: 'A Scout types a promo code in a shop checkout, in the built-in browser',
  },
  context: {
    width: 2080,
    height: 1462,
    phone: { width: 800, height: 400 },
    alt: 'The goal and the decisions every agent of a session reads',
  },
  storage: {
    width: 2080,
    height: 1560,
    alt: 'Old worktrees and merged branches that are safe to remove',
  },
  graph: {
    width: 2080,
    height: 1170,
    phone: { width: 800, height: 864 },
    alt: 'The agents of a run in order, with the one that failed open to show why',
  },
  spend: {
    width: 2080,
    height: 992,
    alt: 'What one provider cost this month and how much of the limit is left',
  },
  voice: {
    width: 800,
    height: 1376,
    isPhoneOnly: true,
    alt: 'A spoken request to merge a pull request, waiting for a yes',
  },
} as const satisfies Record<string, ShotData>;

export type ShotId = keyof typeof SHOTS;
