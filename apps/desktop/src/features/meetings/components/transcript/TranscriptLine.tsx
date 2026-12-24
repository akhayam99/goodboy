import { IconButton } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import type { MeetingId, MeetingTranscriptLine } from '@goodboy/types';
import { MEETING_STOP_FIRST_LINE } from '../../../../store/slices/meetings/meetingsErrors';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { TRANSCRIPT_LINE_COPY } from '../../copy/transcriptLineCopy';
import { removeTranscriptLines } from '../../removeTranscriptLines';
import { offsetLabelOf } from '../../transcriptOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly line: MeetingTranscriptLine;
  readonly runIds: ReadonlyArray<string>;
  readonly isTranscribing: boolean;
};

export const TranscriptLine = ({ meetingId, line, runIds, isTranscribing }: Props) => {
  const blockedReason = isTranscribing ? MEETING_STOP_FIRST_LINE : null;
  const remove = (): void => void removeTranscriptLines({ meetingId, lineIds: [line.id] });
  return (
    <ObjectMenuTrigger
      target={{
        kind: 'transcriptLine',
        isTranscribing,
        isInRun: runIds.length > 1,
        onRemove: remove,
        onRemoveRun: () => void removeTranscriptLines({ meetingId, lineIds: runIds }),
      }}
      anchorKey={`transcript-line:${line.id}`}
    >
      {(menu) => (
        <li
          className="group/row flex min-w-0 items-start gap-default text-body"
          onContextMenu={menu.onContextMenu}
          onKeyDown={menu.onKeyDown}
        >
          <span className="w-12 shrink-0 text-meta tabular-nums text-faint-foreground">
            {offsetLabelOf({ ms: line.startMs })}
          </span>
          <span className="min-w-0 flex-1 px-2 text-foreground">{line.text}</span>
          <span className="row-actions flex shrink-0">
            <IconButton
              icon={Trash2}
              label={TRANSCRIPT_LINE_COPY.removeLabel}
              tooltip={blockedReason ?? undefined}
              size="xs"
              disabled={blockedReason !== null}
              onClick={remove}
            />
          </span>
        </li>
      )}
    </ObjectMenuTrigger>
  );
};
