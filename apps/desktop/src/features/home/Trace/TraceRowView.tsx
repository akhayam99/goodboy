import { CircleX } from '@goodboy/ui/icons';
import { Button, cn, ICON_SIZE, tintClasses } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { WORK_STATE_TONE } from '../../../shared/utils/workStateTone';
import { dayLabelOf } from '../../../shared/utils/time/dayLabelOf';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { openArtifactPage } from '../../artifacts/openArtifactPage';
import { pullRequestStateToneOf } from '../../branch/pullRequestStateToneOf';
import { HomeRow } from '../HomeRow';
import type { TraceRow } from '../model/traceOf';
import { openSessionPlace } from '../openSessionPlace';
import { transcriptVerbOf } from '../reads/transcriptVerbOf';

type Props = {
  readonly row: TraceRow;
  readonly now: number;
};

const STEP = {
  opened: { word: 'Opened', state: 'open' },
  approved: { word: 'Approved', state: 'approved' },
  merged: { word: 'Merged', state: 'merged' },
  closed: { word: 'Closed', state: 'closed' },
} as const;

const Report = CONCEPT_ICONS.report;
const Meeting = CONCEPT_ICONS.meetings;

const FAILED = tintClasses(WORK_STATE_TONE.failed);

export const TraceRowView = ({ row, now }: Props) => {
  const viewMeeting = useAppStore((state) => state.viewMeeting);
  const day = dayLabelOf({ at: row.atMs, now });
  const clock = formatClock({ at: row.atMs });
  const at = day === 'Today' ? clock : `${day} ${clock}`;
  switch (row.kind) {
    case 'request': {
      const { word, state } = STEP[row.step];
      const { icon: Icon, iconClass, tone } = pullRequestStateToneOf({ state });
      return (
        <HomeRow
          lead={<Icon size={ICON_SIZE.row} aria-hidden className={iconClass} />}
          title={
            <>
              <span className={tintClasses(tone).text}>{word}</span>
              {` ${row.number} ${row.title}`}
            </>
          }
          label={`Open ${row.title}, ${word} ${row.number}`}
          onOpen={() => openSessionPlace({ sessionId: row.sessionId })}
          aside={at}
        />
      );
    }
    case 'stopped':
      return (
        <HomeRow
          lead={<CircleX size={ICON_SIZE.row} aria-hidden className={FAILED.icon} />}
          title={
            <>
              <span className={FAILED.text}>Stopped</span>
              {` ${row.title}`}
            </>
          }
          label={`Open ${row.title}, stopped`}
          onOpen={() => openSessionPlace({ sessionId: row.sessionId })}
          aside={at}
        />
      );
    case 'report':
      return (
        <HomeRow
          lead={<Report size={ICON_SIZE.row} aria-hidden className="text-muted-foreground" />}
          title={`Report ${row.title}`}
          label={`Open the report ${row.title}`}
          onOpen={() => openArtifactPage({ sessionId: row.sessionId, artifactId: row.artifactId })}
          aside={at}
        />
      );
    case 'meeting': {
      const verb = transcriptVerbOf({ reason: row.reason });
      const open = (): void => void viewMeeting({ meetingId: row.meetingId });
      return (
        <HomeRow
          lead={
            <Meeting
              size={ICON_SIZE.row}
              aria-hidden
              className={cn(row.reason === 'failed' ? FAILED.icon : 'text-muted-foreground')}
            />
          }
          title={
            row.reason === 'failed' ? (
              <>
                <span className={FAILED.text}>Not transcribed</span>
                {` ${row.title}`}
              </>
            ) : (
              row.title
            )
          }
          label={`Open ${row.title}`}
          onOpen={open}
          aside={at}
          action={
            <Button
              size="sm"
              variant="quiet"
              aria-label={`${verb} for ${row.title}`}
              onClick={open}
            >
              {verb}
            </Button>
          }
        />
      );
    }
    default: {
      const exhaustive: never = row;
      return exhaustive;
    }
  }
};
