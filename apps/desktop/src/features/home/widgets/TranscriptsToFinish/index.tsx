import { Button, StatusMark } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { formatDayMonth } from '../../../../shared/utils/time/formatDayMonth';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { HOME_WIDGETS, type WidgetSize } from '../../grid/homeWidgets';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { useTranscriptsToFinish } from '../../hooks/useTranscriptsToFinish';
import { EmptyLine } from '../../WidgetCard/EmptyLine';
import { HeroNumber } from '../../WidgetCard/HeroNumber';
import { rowsFor } from '../../WidgetCard/rowsFor';
import { WidgetCard } from '../../WidgetCard';
import { WidgetRow } from '../../WidgetCard/WidgetRow';
import { WidgetSkeleton } from '../../WidgetCard/WidgetSkeleton';
import { transcriptVerbOf } from './transcriptVerbOf';

type Props = {
  readonly facts: HomeFacts;
  readonly size: WidgetSize;
};

const MAX_ROWS = 3;

export const TranscriptsToFinish = ({ facts, size }: Props) => {
  const read = useTranscriptsToFinish({ limit: MAX_ROWS });
  const viewMeeting = useAppStore((state) => state.viewMeeting);
  const result = read.status === 'ready' ? read.value : null;
  const isLoading = facts.isLoading || read.status === 'loading';
  return (
    <WidgetCard
      id="transcriptsToFinish"
      title={HOME_WIDGETS.transcriptsToFinish.title}
      icon={CONCEPT_ICONS.meetings}
      count={result === null ? 0 : result.total}
      tone={result !== null && result.failedCount > 0 ? 'warning' : 'neutral'}
    >
      {isLoading ? (
        <WidgetSkeleton label="Loading your transcripts" />
      ) : read.status === 'failed' ? (
        <EmptyLine
          text="Couldn't read your meetings."
          action={
            <Button size="xs" variant="quiet" isFlush onClick={read.retry}>
              Try again
            </Button>
          }
        />
      ) : result === null || result.total === 0 ? (
        <EmptyLine text="Every transcript has its report." />
      ) : size === 'S' ? (
        <HeroNumber value={String(result.total)} unit="to finish" />
      ) : (
        <ul className="flex min-w-0 flex-1 flex-col">
          {result.rows.slice(0, rowsFor({ size })).map((row) => {
            const open = (): void => void viewMeeting({ meetingId: row.meetingId });
            const verb = transcriptVerbOf({ reason: row.reason });
            return (
              <WidgetRow
                key={row.meetingId}
                lead={
                  <StatusMark
                    mark={{ kind: 'dot', tone: row.reason === 'failed' ? 'danger' : 'unread' }}
                  />
                }
                title={row.title}
                meta={joinFacts({
                  facts: [
                    formatDayMonth({ at: row.startAt }),
                    row.reason === 'failed' ? 'Transcription failed' : 'No report yet',
                  ],
                })}
                label={`${verb} for ${row.title}`}
                onOpen={open}
                trailing={
                  <Button
                    size="sm"
                    variant="quiet"
                    intent={actionIntentOf({ verb })}
                    aria-label={`${verb} for ${row.title}`}
                    onClick={open}
                  >
                    {verb}
                  </Button>
                }
              />
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
};
