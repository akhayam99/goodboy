import { Trash2 } from '@goodboy/ui/icons';
import { TRANSCRIPT_LINE_COPY } from '../../meetings/copy/transcriptLineCopy';
import { MEETING_STOP_FIRST_LINE } from '../../../store/slices/meetings/meetingsErrors';
import type { ObjectKindDefinition, TranscriptLineActionTarget } from '../types';

export type TranscriptLineFacts = {
  readonly isTranscribing: boolean;
  readonly isInRun: boolean;
  readonly onRemove: () => void;
  readonly onRemoveRun: () => void;
};

export const TRANSCRIPT_LINE_KIND: ObjectKindDefinition<
  TranscriptLineActionTarget,
  TranscriptLineFacts
> = {
  noun: 'line',
  facts: ({ target }) => ({
    isTranscribing: target.isTranscribing,
    isInRun: target.isInRun,
    onRemove: target.onRemove,
    onRemoveRun: target.onRemoveRun,
  }),
  actions: [
    {
      id: 'transcriptLine.remove',
      label: TRANSCRIPT_LINE_COPY.removeLabel,
      icon: Trash2,
      group: 'danger',
      isUndoable: true,
      when: () => true,
      blockedReason: ({ facts }) => (facts.isTranscribing ? MEETING_STOP_FIRST_LINE : null),
      run: ({ facts }) => facts.onRemove(),
    },
    {
      id: 'transcriptLine.removeRun',
      label: TRANSCRIPT_LINE_COPY.removeRunLabel,
      icon: Trash2,
      group: 'danger',
      isUndoable: true,
      when: ({ facts }) => facts.isInRun,
      blockedReason: ({ facts }) => (facts.isTranscribing ? MEETING_STOP_FIRST_LINE : null),
      run: ({ facts }) => facts.onRemoveRun(),
    },
  ],
};
