import { useAppStore } from '../../../../store';
import { sourceNameOf } from '../../connect/sourceNameOf';
import { CalendarProblem } from './CalendarProblem';
import { MacAccessLostNotice } from '../../connect/MacAccessLostNotice';

type Props = {
  readonly onRetry: () => Promise<void>;
};

const FALLBACK_LABEL = 'A calendar';

export const FailedSourcesNotice = ({ onRetry }: Props) => {
  const failures = useAppStore((state) => state.calendarDay?.failedSources);
  const sources = useAppStore((state) => state.calendarSources);
  if (failures === undefined || failures.length === 0) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {failures.map((failure) => {
        const source = sources.find((entry) => entry.id === failure.sourceId);
        const name = source === undefined ? FALLBACK_LABEL : sourceNameOf({ source });
        return failure.kind === 'no_access' ? (
          <MacAccessLostNotice key={failure.sourceId} onReconnected={onRetry} />
        ) : (
          <CalendarProblem
            key={failure.sourceId}
            title={`Couldn't read ${name}`}
            body={failure.message}
            onRetry={onRetry}
          />
        );
      })}
    </div>
  );
};
