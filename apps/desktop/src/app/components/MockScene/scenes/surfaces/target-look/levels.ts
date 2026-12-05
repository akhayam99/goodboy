export type LevelId = 1 | 2 | 3 | 4 | 5;

export type LevelSpec = {
  readonly id: LevelId;
  readonly name: string;
  readonly help: string;
};

export const LEVELS: ReadonlyArray<LevelSpec> = [
  { id: 1, name: 'Asks often', help: 'Asks before edits, commands and each agent.' },
  {
    id: 2,
    name: 'Asks before risky steps',
    help: 'Edits on its own. Asks before commands that write, pushes and new agents.',
  },
  {
    id: 3,
    name: 'Works on its own',
    help: 'After you approve the plan it edits, runs, pushes its own branch and fixes failing checks.',
  },
  {
    id: 4,
    name: 'Asks only when unclear',
    help: 'Approves its own plan, a force push on its own branch and protected files.',
  },
  {
    id: 5,
    name: 'Free to act',
    help: 'Never asks you inside the goal. A doubt goes to an agent that knows the product.',
  },
];

export const DEFAULT_LEVEL: LevelId = 3;
