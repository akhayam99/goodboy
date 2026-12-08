import { useState } from 'react';
import { Button, OverflowMenu, copyToClipboard, type MenuEntry } from '@goodboy/ui';
import { MEETING_STOP_FIRST_LINE } from '../../../store/slices/meetings/meetingsErrors';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { meetingMarkdownOf } from '../meetingMarkdownOf';
import { speakerNamesOf } from '../transcriptOf';

type Props = {
  readonly detail: MeetingPageDetail;
  readonly onDelete: () => void;
};

export const MeetingActions = ({ detail, onDelete }: Props) => {
  const { state, notes, lines, speakers, report } = detail;
  const [isCopied, setIsCopied] = useState(false);
  const canDelete = state.transcriptMinutes !== null || state.hasReport;
  const canCopy = canDelete || state.noteCount > 0;
  const copyLabel = isCopied ? 'Copied' : 'Copy meeting';

  const copy = async (): Promise<void> => {
    await copyToClipboard({
      text: meetingMarkdownOf({
        meeting: state.meeting,
        notes,
        lines,
        names: speakerNamesOf({ speakers }),
        report,
      }),
    });
    setIsCopied(true);
  };

  const entries: ReadonlyArray<MenuEntry> = [
    { kind: 'item', key: 'copy', label: copyLabel, shouldStayOpen: true, onSelect: copy },
    {
      kind: 'item',
      key: 'delete',
      label: 'Delete transcript',
      isDestructive: true,
      onSelect: onDelete,
    },
  ];

  return (
    <div
      data-meeting-actions=""
      className="flex min-w-0 flex-wrap items-center justify-end gap-tight"
    >
      {canDelete && state.isTranscribing ? (
        <span className="text-meta text-faint-foreground">{MEETING_STOP_FIRST_LINE}</span>
      ) : null}
      {canDelete && !state.isTranscribing ? (
        <OverflowMenu label="Meeting actions" entries={entries} />
      ) : null}
      {!canDelete && canCopy ? (
        <Button size="sm" variant="quiet" onClick={() => void copy()}>
          {copyLabel}
        </Button>
      ) : null}
    </div>
  );
};
