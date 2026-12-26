import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { countNoun } from '../../../shared/utils/countNoun';
import { NAMES } from '../../../shared/utils/names';
import type { ActionDefinition } from '../types';
import { deleteFolderAndBranch } from './deleteFolderAndBranch';
import { hasWorkOnlyInFolderOf } from './hasWorkOnlyInFolderOf';
import type { MountFacts } from './mountFacts';
import { mountCleanUpWordsOf } from './mountCleanUpWordsOf';

const CLOSE_INSTEAD_NOTE = `${NAMES.closeBranch} keeps the local branch and removes the folder.`;

const CLOSE_KEEPING_NOTE = `${NAMES.closeBranch} keeps the local branch and the folder.`;

type Params = {
  readonly facts: MountFacts;
};

const notesOf = ({ facts }: Params): ReadonlyArray<string> =>
  facts.dirty > 0
    ? [
        `${countNoun({ count: facts.dirty, one: 'file is', many: 'files are' })} not committed in its folder. Delete stops and keeps them.`,
        CLOSE_KEEPING_NOTE,
      ]
    : [hasWorkOnlyInFolderOf({ facts }) ? CLOSE_KEEPING_NOTE : CLOSE_INSTEAD_NOTE];

export const MOUNT_CLEAN_UP_ACTION: ActionDefinition<MountFacts> = {
  id: 'mount.cleanUp',
  readNeeds: ['git', 'host'],
  readingSlot: 'inline',
  label: `${NAMES.deleteFolderAndBranch}…`,
  icon: CONCEPT_ICONS.delete,
  group: 'danger',
  placement: ({ facts }) => (facts.isBranchGone ? 'palette' : 'everywhere'),
  isUndoable: true,
  when: ({ facts }) => !facts.isClosed && facts.worktreePath !== null && facts.pr === 'merged',
  slot: () => 'inline',
  pendingLabel: () => 'Deleting…',
  confirm: ({ facts }) => ({
    title: `Delete the folder and the branch ${facts.branch}?`,
    description: 'Your after-merge setting decides about the branch on origin.',
    confirmLabel: NAMES.deleteFolderAndBranch,
    role: 'danger',
    altActionId: 'mount.close',
    altLabel: NAMES.closeBranch,
    notes: notesOf({ facts }),
    ...mountCleanUpWordsOf({ facts }),
  }),
  run: ({ facts, env }) => deleteFolderAndBranch({ facts, env, isOnItsPage: false }),
};
