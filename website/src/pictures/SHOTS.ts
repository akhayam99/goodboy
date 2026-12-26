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
    phone: { width: 800, height: 816 },
    alt: 'A Goodboy session where agents from Cursor, Copilot, OpenCode and Moonshot work on one task',
  },
  start: {
    width: 2080,
    height: 1034,
    phone: { width: 800, height: 1208 },
    alt: 'A Linear issue open in Goodboy, with the Start button',
  },
  plan: {
    width: 2080,
    height: 1116,
    phone: { width: 800, height: 1168 },
    alt: 'The Lead asks you to approve a plan with three steps',
  },
  run: {
    width: 2080,
    height: 1082,
    phone: { width: 800, height: 1448 },
    alt: 'Seven agents of one task, each on a different model, with what they are doing',
  },
  fix: {
    width: 2080,
    height: 1260,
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
    height: 1576,
    phone: { width: 800, height: 976 },
    alt: 'Heavy, standard and light models from eight providers, each with a switch',
  },
  order: {
    width: 2080,
    height: 1650,
    phone: { width: 800, height: 1072 },
    alt: 'Eight providers in order, with the first one at its limit',
  },
  meeting: {
    width: 2080,
    height: 1368,
    phone: { width: 800, height: 1540 },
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
    alt: 'The goal and the decisions every agent of a session reads',
  },
  storage: {
    width: 2080,
    height: 1560,
    alt: 'Old worktrees and merged branches that are safe to remove',
  },
  graph: {
    width: 2080,
    height: 1306,
    alt: 'The agents of a run in order, with one open to show its model',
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
