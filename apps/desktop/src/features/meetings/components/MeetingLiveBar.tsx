import { useState } from 'react';
import { Button, StatusDot, copyToClipboard } from '@goodboy/ui';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { UnknownLinkConfirm } from '../../calendar/components/UnknownLinkConfirm';
import { useMeetingBar } from '../hooks/useMeetingBar';
import { meetingMarkdownOf } from '../meetingMarkdownOf';
import { speakerNamesOf } from '../transcriptOf';
import { PrepareReportActions } from '../report/PrepareReportActions';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';

type Props = {
  readonly detail: MeetingPageDetail;
  readonly prepare: PrepareReportView;
};

export const MeetingLiveBar = ({ detail, prepare }: Props) => {
  const { state, lines, speakers, notes, report } = detail;
  const bar = useMeetingBar({
    meeting: state.meeting,
    minutes: state.transcriptMinutes,
    canCopy: state.noteCount > 0 || state.hasReport,
  });
  const [isCopied, setIsCopied] = useState(false);
  const { view } = bar;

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
    <div
      data-meeting-bar={view.moment}
      role="group"
      aria-label="Transcript"
      className="flex min-w-0 flex-col gap-2"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {view.dot === null ? null : (
          <StatusDot tone={view.dot} size="sm" pulsing={view.isPulsing} />
        )}
        <span role="status" className="text-row tabular-nums text-foreground">
          {view.text}
        </span>
        {view.hint === null ? null : (
          <span className="min-w-0 text-meta text-muted-foreground">{view.hint}</span>
        )}
        <span className="flex-1" />
        {view.actions.map((action) => {
          const look = actionButtonLookOf({ verb: action.label, variant: action.variant });
          return (
            <Button
              key={action.key}
              variant={look.variant}
              intent={look.intent}
              size="sm"
              disabled={action.isDisabled || bar.isBusy}
              onClick={() => {
                if (action.key === 'copy') {
                  void copy();
                  return;
                }
                bar.run({ key: action.key });
              }}
            >
              {action.key === 'copy' && isCopied ? 'Copied' : action.label}
            </Button>
          );
        })}
        {view.hasReport && lines.length > 0 ? <PrepareReportActions report={prepare} /> : null}
      </div>
      {bar.isLinkAsked && bar.link !== null ? (
        <UnknownLinkConfirm
          link={bar.link}
          onConfirm={bar.confirmLink}
          onCancel={bar.dismissLink}
        />
      ) : null}
    </div>
  );
};
