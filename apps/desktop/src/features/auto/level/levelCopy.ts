import type { AutoLevel, MergeReach } from '@goodboy/core/auto';
import { NAMES } from '../../../shared/utils/names';

export type LevelCopy = Readonly<{
  name: string;
  help: string;
}>;

export const LEVEL_TITLE = NAMES.initiative;

export const LEVEL_REACH = {
  goal: 'This goal reaches a pull request. It merges only when the goal or the workflow says so.',
  never: 'This goal reaches a pull request. Merging is yours.',
  green: 'This goal reaches a pull request. It merges once reviews and checks pass.',
} as const satisfies Readonly<Record<MergeReach, string>>;

export const LEVEL_COPY = {
  1: { name: 'Asks often', help: 'Asks before edits, commands and each agent.' },
  2: {
    name: 'Asks before risky steps',
    help: 'Edits on its own. Asks before commands that write and before new agents.',
  },
  3: {
    name: 'Works on its own',
    help: 'After you approve the plan, it edits, runs commands and fixes checks.',
  },
  4: {
    name: 'Asks only when unclear',
    help: 'Approves its own plan, force pushes its own branch, edits protected files.',
  },
  5: {
    name: 'Free to act',
    help: 'Never asks inside the goal. An agent that knows the product settles doubts.',
  },
} as const satisfies Readonly<Record<AutoLevel, LevelCopy>>;

type LevelParams = {
  readonly level: AutoLevel;
};

export const levelLabelOf = ({ level }: LevelParams): string =>
  `${LEVEL_TITLE} level ${level}, ${LEVEL_COPY[level].name}`;
