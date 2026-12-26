import { Copy, Play, Trash2, Undo2 } from '@goodboy/ui/icons';
import type { ObjectKindDefinition, WorkflowActionTarget } from '../types';

export type WorkflowFacts = {
  readonly onStart: (() => void) | null;
  readonly onDuplicate: () => void;
  readonly onUndoChanges: (() => void) | null;
  readonly onDelete: (() => void | Promise<void>) | null;
};

export const WORKFLOW_KIND: ObjectKindDefinition<WorkflowActionTarget, WorkflowFacts> = {
  noun: 'workflow',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'workflow.start',
      label: 'Start a run',
      icon: Play,
      group: 'next',
      when: ({ facts }) => facts.onStart !== null,
      run: ({ facts }) => facts.onStart?.(),
    },
    {
      id: 'workflow.duplicate',
      label: 'Duplicate',
      icon: Copy,
      group: 'act',
      when: () => true,
      run: ({ facts }) => facts.onDuplicate(),
    },
    {
      id: 'workflow.undoChanges',
      label: 'Undo changes',
      icon: Undo2,
      group: 'act',
      when: ({ facts }) => facts.onUndoChanges !== null,
      run: ({ facts }) => facts.onUndoChanges?.(),
    },
    {
      id: 'workflow.delete',
      label: 'Delete',
      icon: Trash2,
      group: 'danger',
      isUndoable: true,
      when: ({ facts }) => facts.onDelete !== null,
      run: ({ facts }) => facts.onDelete?.(),
    },
  ],
};
