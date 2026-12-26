import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import { openFolderAction } from '../openFolderAction';
import { openInConfiguredTerminal } from '../../../shared/lib/terminalApp';
import type { ActionDefinition } from '../types';
import type { SessionFacts } from './session';
import { sessionWorktreeChoicesOf } from './sessionWorktreeChoicesOf';
import { sessionWorktreesOf } from './sessionWorktreesOf';

const NO_WORKTREE_REASON = 'This session has no worktree yet';

type PathParams = {
  readonly facts: SessionFacts;
  readonly choice: string | null;
};

const chosenPathOf = ({ facts, choice }: PathParams): string | null =>
  sessionWorktreesOf({ facts }).find((worktree) => worktree.id === choice)?.path ??
  facts.worktreePath;

export const SESSION_EXTERNAL_OPEN_ACTIONS: ReadonlyArray<ActionDefinition<SessionFacts>> = [
  {
    id: 'session.editor',
    label: 'Open in editor',
    icon: CONCEPT_ICONS.editor,
    group: 'open',
    placement: 'palette',
    when: ({ facts }) => !facts.isArchived,
    blockedReason: ({ facts }) => (facts.worktreePath === null ? NO_WORKTREE_REASON : null),
    choices: sessionWorktreeChoicesOf,
    run: ({ facts, choice }) =>
      openFolderAction({ path: chosenPathOf({ facts, choice }), sessionId: facts.sessionId }),
  },
  {
    id: 'session.terminalApp',
    label: NAMES.openInExternalTerminal,
    icon: CONCEPT_ICONS.terminal,
    group: 'open',
    placement: 'palette',
    when: ({ facts }) => !facts.isArchived,
    blockedReason: ({ facts }) => (facts.worktreePath === null ? NO_WORKTREE_REASON : null),
    choices: sessionWorktreeChoicesOf,
    run: async ({ facts, env, choice }) => {
      const path = chosenPathOf({ facts, choice });
      if (path === null) {
        return;
      }
      await openInConfiguredTerminal({ path, state: env.getState() });
    },
  },
];
