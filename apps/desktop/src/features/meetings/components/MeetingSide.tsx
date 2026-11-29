import { useState } from 'react';
import {
  Button,
  copyToClipboard,
  ICON_SIZE,
  InlineConfirm,
  SectionLabel,
  Switch,
} from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import { ALLOW_ASK_COPY } from '../copy/allowAskCopy';
import { allowAskLineOf } from '../copy/allowAskLineOf';
import { deleteForGoodConfirmOf } from '../copy/deleteForGoodConfirmOf';
import { KEEP_TRANSCRIPT_LABEL } from '../copy/keepTranscriptLabel';
import { retentionLineOf } from '../copy/retentionLineOf';
import { meetingMarkdownOf } from '../meetingMarkdownOf';
import { speakerNamesOf, wordCountOf } from '../transcriptOf';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';

type Props = {
  readonly detail: MeetingPageDetail;
};

const PROVIDER_LABEL = 'your provider';

export const MeetingSide = ({ detail }: Props) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const setMeetingCanAskRead = useAppStore((state) => state.setMeetingCanAskRead);
  const setMeetingKept = useAppStore((state) => state.setMeetingKept);
  const deleteMeetingForGood = useAppStore((state) => state.deleteMeetingForGood);
  const { state, lines, speakers, notes, report } = detail;
  const meetingId = state.meeting.id;
  const hasTranscript = state.transcriptMinutes !== null;
  const canDelete = hasTranscript || state.hasReport;
  const confirm = deleteForGoodConfirmOf({ minutes: state.transcriptMinutes ?? 0 });

  const copyMarkdown = async (): Promise<void> => {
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
    <aside data-meeting-side="" className="flex min-w-0 flex-col gap-4">
      {hasTranscript ? (
        <section className="flex flex-col gap-1">
          <SectionLabel label="Who can read it" headingLevel={3} />
          <Switch
            checked={state.meeting.canAskRead}
            label={state.meeting.canAskRead ? ALLOW_ASK_COPY.stopLabel : ALLOW_ASK_COPY.allowLabel}
            onChange={(next) =>
              void setMeetingCanAskRead({ meetingId, canAskRead: next, now: Date.now() })
            }
          />
          <p className="text-meta text-muted-foreground">
            {allowAskLineOf({ words: wordCountOf({ lines }), providerLabel: PROVIDER_LABEL })}
          </p>
        </section>
      ) : null}
      {hasTranscript ? (
        <section className="flex flex-col gap-1">
          <SectionLabel label="Retention" headingLevel={3} />
          <Switch
            checked={state.isKept}
            label={KEEP_TRANSCRIPT_LABEL}
            onChange={(next) => void setMeetingKept({ meetingId, isKept: next, now: Date.now() })}
          />
          {state.expiresAt === null ? null : (
            <p className="text-meta text-muted-foreground">
              {retentionLineOf({ deletedOn: formatDayMonth({ at: state.expiresAt }) })}
            </p>
          )}
        </section>
      ) : null}
      <section className="flex flex-col items-start gap-1">
        <Button size="sm" variant="secondary" onClick={() => void copyMarkdown()}>
          Copy as Markdown
        </Button>
        {isCopied ? <span className="text-meta text-faint-foreground">Copied</span> : null}
      </section>
      {canDelete && !isConfirming ? (
        <Button
          size="sm"
          variant="ghost-danger"
          intent="destructive"
          className="self-start"
          onClick={() => setIsConfirming(true)}
        >
          Delete transcript
        </Button>
      ) : null}
      {canDelete && isConfirming ? (
        <InlineConfirm
          role="danger"
          icon={<Trash2 size={ICON_SIZE.notice} aria-hidden />}
          title={confirm.title}
          description={confirm.line}
          confirmLabel={confirm.confirmLabel}
          cancelLabel={confirm.cancelLabel}
          onConfirm={async () => {
            await deleteMeetingForGood({ meetingId, now: Date.now() });
          }}
          onCancel={() => setIsConfirming(false)}
        />
      ) : null}
    </aside>
  );
};
