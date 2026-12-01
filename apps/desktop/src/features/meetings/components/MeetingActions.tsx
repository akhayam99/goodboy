import { useState } from 'react';
import { Button, copyToClipboard } from '@goodboy/ui';
import { PrepareReportActions } from '../report/PrepareReportActions';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { meetingMarkdownOf } from '../meetingMarkdownOf';
import { speakerNamesOf } from '../transcriptOf';
import { MEETING_STOP_FIRST_LINE } from '../../../store/slices/meetings/meetingsErrors';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';

type Props = {
  readonly detail: MeetingPageDetail;
  readonly prepare: PrepareReportView;
  readonly onDelete: () => void;
};

export const MeetingActions = ({ detail, prepare, onDelete }: Props) => {
  const [isCopied, setIsCopied] = useState(false);
  const { state, lines, speakers, notes, report } = detail;
  const canDelete = state.transcriptMinutes !== null || state.hasReport;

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

  return (
    <div data-meeting-actions="" className="flex min-w-0 flex-wrap items-center justify-end gap-2">
      {isCopied ? <span className="text-meta text-faint-foreground">Copied</span> : null}
      {canDelete && state.isTranscribing ? (
        <span className="text-meta text-faint-foreground">{MEETING_STOP_FIRST_LINE}</span>
      ) : null}
      {canDelete && !state.isTranscribing ? (
        <Button size="sm" variant="ghost-danger" intent="destructive" onClick={onDelete}>
          Delete transcript
        </Button>
      ) : null}
      <Button size="sm" variant="secondary" onClick={() => void copy()}>
        Copy as Markdown
      </Button>
      {lines.length > 0 ? <PrepareReportActions report={prepare} /> : null}
    </div>
  );
};
