import { Copy, RotateCcw } from '@goodboy/ui/icons';
import type { ObjectKindDefinition, WorkspacePageActionTarget } from '../types';

export type WorkspacePageFacts = {
  readonly onCopy: (() => void) | null;
  readonly onRestore: () => void;
};

export const WORKSPACE_PAGE_KIND: ObjectKindDefinition<
  WorkspacePageActionTarget,
  WorkspacePageFacts
> = {
  noun: 'workspace page',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'workspacePage.copySettings',
      label: 'Copy settings from a workspace',
      icon: Copy,
      group: 'act',
      when: ({ facts }) => facts.onCopy !== null,
      run: ({ facts }) => facts.onCopy?.(),
    },
    {
      id: 'workspacePage.restoreRules',
      label: 'Put every rule back to default',
      icon: RotateCcw,
      group: 'act',
      when: () => true,
      run: ({ facts }) => facts.onRestore(),
    },
  ],
};
