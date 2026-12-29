import type { GoodboyIgnoreMode } from '@goodboy/types';
import { computerWord } from '../../../shared/platform/computerWord';

type GoodboyIgnoreChoice = {
  readonly mode: Exclude<GoodboyIgnoreMode, 'existing'>;
  readonly label: string;
  readonly hint: string;
};

export const GOODBOY_IGNORE_CHOICES: ReadonlyArray<GoodboyIgnoreChoice> = [
  {
    mode: 'this-mac',
    label: `This ${computerWord()} only`,
    hint: 'Nothing to commit. Teammates never get the rule.',
  },
  {
    mode: 'project',
    label: "The folder's .gitignore",
    hint: 'Teammates get it after you commit and push.',
  },
  {
    mode: 'global',
    label: 'All your repositories',
    hint: 'Adds .goodboy/ to your global git ignore. No folder file changes.',
  },
];
