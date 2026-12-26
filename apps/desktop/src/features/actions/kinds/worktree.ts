import { Bookmark, CircleHelp, Clock, Code, FolderOpen, Trash2 } from '@goodboy/ui/icons';
import { openInConfiguredTerminal } from '../../../shared/lib/terminalApp';
import { revealLabelOf } from '../../../shared/utils/revealLabelOf';
import type { ObjectKindDefinition, WorktreeActionTarget } from '../types';
import { VERBS } from '../../../shared/utils/verbs';

export const KEEP_DAYS = 30;

export type WorktreeRemoveIntent = 'safe' | 'force' | 'untracked';

type WorktreeKeepParams = {
  readonly days: number | null;
};

type WorktreeRemoveParams = {
  readonly intent: WorktreeRemoveIntent;
};

export type WorktreeFacts = {
  readonly path: string;
  readonly isInUse: boolean;
  readonly isKept: boolean;
  readonly removeIntent: WorktreeRemoveIntent | null;
  readonly onReveal: () => void;
  readonly onEditor: () => void;
  readonly onKeep: (params: WorktreeKeepParams) => void;
  readonly onStopKeeping: () => void;
  readonly onRemove: (params: WorktreeRemoveParams) => void | Promise<void>;
  readonly onLearn: () => void;
};

type FactsOnly = { readonly facts: WorktreeFacts };

const canKeep = ({ facts }: FactsOnly): boolean => !facts.isInUse && !facts.isKept;

export const WORKTREE_KIND: ObjectKindDefinition<WorktreeActionTarget, WorktreeFacts> = {
  noun: 'worktree',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'worktree.reveal',
      label: () => revealLabelOf(),
      icon: FolderOpen,
      group: 'open',
      when: () => true,
      run: ({ facts }) => facts.onReveal(),
    },
    {
      id: 'worktree.editor',
      label: 'Open in editor',
      icon: Code,
      group: 'open',
      when: () => true,
      run: ({ facts }) => facts.onEditor(),
    },
    {
      id: 'worktree.terminalApp',
      ...VERBS.openInExternalTerminal,
      group: 'open',
      placement: 'palette',
      when: () => true,
      run: ({ facts, env }) =>
        openInConfiguredTerminal({ path: facts.path, state: env.getState() }),
    },
    {
      id: 'worktree.keepDays',
      label: `Keep for ${KEEP_DAYS} days`,
      icon: Clock,
      group: 'act',
      placement: 'palette',
      when: canKeep,
      run: ({ facts }) => facts.onKeep({ days: KEEP_DAYS }),
    },
    {
      id: 'worktree.keep',
      label: 'Keep worktree',
      icon: Bookmark,
      group: 'act',
      when: canKeep,
      run: ({ facts }) => facts.onKeep({ days: null }),
    },
    {
      id: 'worktree.stopKeeping',
      label: 'Stop keeping worktree',
      icon: Bookmark,
      group: 'act',
      when: ({ facts }) => !facts.isInUse && facts.isKept,
      run: ({ facts }) => facts.onStopKeeping(),
    },
    {
      id: 'worktree.copyPath',
      ...VERBS.copyPath,
      group: 'copy',
      when: () => true,
      run: ({ facts, env }) => env.copyText({ text: facts.path }),
    },
    {
      id: 'worktree.remove',
      pendingLabel: () => 'Removing…',
      label: ({ facts }) => (facts.removeIntent === 'force' ? 'Remove anyway' : 'Remove'),
      icon: Trash2,
      group: 'danger',
      hasCustomConfirm: true,
      description: ({ facts }) =>
        facts.removeIntent === 'untracked'
          ? 'This folder is removed without a check for changes'
          : null,
      when: ({ facts }) => facts.removeIntent !== null,
      run: async ({ facts }) => {
        if (facts.removeIntent === null) {
          return;
        }
        await facts.onRemove({ intent: facts.removeIntent });
      },
    },
    {
      id: 'worktree.learn',
      label: 'What is a worktree?',
      icon: CircleHelp,
      group: 'open',
      placement: 'palette',
      when: () => true,
      run: ({ facts }) => facts.onLearn(),
    },
  ],
};
