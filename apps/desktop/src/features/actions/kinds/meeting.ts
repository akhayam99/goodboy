import { Copy, GitMerge, Trash2 } from '@goodboy/ui/icons';
import { MEETING_STOP_FIRST_LINE } from '../../../store/slices/meetings/meetingsErrors';
import type {
  MeetingActionTarget,
  MeetingMergeChoice,
  MeetingMergeParams,
  ObjectKindDefinition,
} from '../types';

export type MeetingFacts = {
  readonly canCopy: boolean;
  readonly canDelete: boolean;
  readonly isTranscribing: boolean;
  readonly mergeChoices: ReadonlyArray<MeetingMergeChoice>;
  readonly markdownOf: () => string | Promise<string>;
  readonly onDelete: () => void;
  readonly onMerge: (params: MeetingMergeParams) => void;
};

export const MEETING_KIND: ObjectKindDefinition<MeetingActionTarget, MeetingFacts> = {
  noun: 'meeting',
  facts: ({ target }) => ({
    canCopy: target.canCopy,
    canDelete: target.canDelete,
    isTranscribing: target.isTranscribing,
    mergeChoices: target.mergeChoices,
    markdownOf: target.markdownOf,
    onDelete: target.onDelete,
    onMerge: target.onMerge,
  }),
  actions: [
    {
      id: 'meeting.copy',
      label: 'Copy meeting',
      icon: Copy,
      group: 'next',
      when: ({ facts }) => facts.canCopy,
      run: async ({ facts, env }) => env.copyText({ text: await facts.markdownOf() }),
    },
    {
      id: 'meeting.merge',
      label: 'Merge into another meeting',
      icon: GitMerge,
      group: 'act',
      isUndoable: true,
      when: ({ facts }) => facts.mergeChoices.length > 0 && !facts.isTranscribing,
      choices: ({ facts }) =>
        facts.mergeChoices.map(({ id, label }) => ({ id, label, isCurrent: false })),
      run: ({ facts, choice }) => {
        if (choice === null) {
          return;
        }
        facts.onMerge({ targetId: choice });
      },
    },
    {
      id: 'meeting.delete',
      label: 'Delete transcript',
      icon: Trash2,
      group: 'danger',
      isUndoable: true,
      when: ({ facts }) => facts.canDelete,
      blockedReason: ({ facts }) => (facts.isTranscribing ? MEETING_STOP_FIRST_LINE : null),
      run: ({ facts }) => facts.onDelete(),
    },
  ],
};
