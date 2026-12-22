import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import { openFolderAction } from '../openFolderAction';
import { openInConfiguredTerminal } from '../../../shared/lib/terminalApp';
import type { ActionDefinition } from '../types';
import type { SessionFacts } from './session';

const NO_WORKTREE_REASON = 'This session has no worktree yet';

export const SESSION_EXTERNAL_OPEN_ACTIONS: ReadonlyArray<ActionDefinition<SessionFacts>> = [
  {
    id: 'session.editor',
    label: 'Open in editor',
    icon: CONCEPT_ICONS.editor,
    group: 'open',
    placement: 'palette',
    when: ({ facts }) => !facts.isArchived,
    blockedReason: ({ facts }) => (facts.worktreePath === null ? NO_WORKTREE_REASON : null),
    run: ({ facts }) => openFolderAction({ path: facts.worktreePath, sessionId: facts.sessionId }),
  },
  {
    id: 'session.terminalApp',
    label: NAMES.openInExternalTerminal,
    icon: CONCEPT_ICONS.terminal,
    group: 'open',
    placement: 'palette',
    when: ({ facts }) => !facts.isArchived,
    blockedReason: ({ facts }) => (facts.worktreePath === null ? NO_WORKTREE_REASON : null),
    run: async ({ facts, env }) => {
      if (facts.worktreePath === null) {
        return;
      }
      await openInConfiguredTerminal({ path: facts.worktreePath, state: env.getState() });
    },
  },
];
