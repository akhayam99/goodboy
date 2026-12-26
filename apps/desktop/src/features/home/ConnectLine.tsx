import { Button } from '@goodboy/ui';
import { openDestination } from '../../shared/navigation/openDestination';
import { openConnections } from './openConnections';

type Props = {
  readonly canConnectCalendar: boolean;
  readonly canConnectTracker: boolean;
};

export const ConnectLine = ({ canConnectCalendar, canConnectTracker }: Props) => {
  if (!canConnectCalendar && !canConnectTracker) {
    return null;
  }
  return (
    <section aria-label="Not connected" className="flex min-w-0 flex-wrap items-center gap-default">
      <span className="text-meta text-faint-foreground">Not connected</span>
      {canConnectCalendar ? (
        <Button
          size="xs"
          variant="quiet"
          isFlush
          onClick={() => openDestination({ id: 'calendar' })}
        >
          Connect a calendar
        </Button>
      ) : null}
      {canConnectTracker ? (
        <Button size="xs" variant="quiet" isFlush onClick={openConnections}>
          Connect a tracker
        </Button>
      ) : null}
    </section>
  );
};
