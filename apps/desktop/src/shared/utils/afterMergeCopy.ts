import type { AfterMergeRule } from '@goodboy/types';
import { computerWord } from '../platform/computerWord';

export const AFTER_MERGE_LABEL: Readonly<Record<AfterMergeRule, string>> = {
  ask: 'Ask first',
  local: `Delete folder and branch on this ${computerWord()}`,
  'local-and-origin': 'Also delete the branch on origin',
};

export const AFTER_MERGE_SHORT_LABEL: Readonly<Record<AfterMergeRule, string>> = {
  ask: 'Ask first',
  local: `Delete on this ${computerWord()}`,
  'local-and-origin': 'Delete here and on origin',
};

export const AFTER_MERGE_NEVER =
  'Skips branches no session made here, or with new commits or uncommitted changes.';

export const AFTER_MERGE_HELP: Readonly<Record<AfterMergeRule, string>> = {
  ask: 'You get an offer to remove the folder and the branch.',
  local: 'Never one with new commits, or changes you have not committed.',
  'local-and-origin': 'Never one with new commits, or changes you have not committed.',
};

type NoteParams = {
  readonly projectNames: ReadonlyArray<string>;
};

export const githubAutoDeleteNote = ({ projectNames }: NoteParams): string =>
  `GitHub already deletes merged branches in ${new Intl.ListFormat('en').format(projectNames)}.`;
