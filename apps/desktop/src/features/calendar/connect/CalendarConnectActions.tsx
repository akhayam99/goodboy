import { useState } from 'react';
import { Button, ICON_SIZE, Notice } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import { AccessRefusedNotice } from './AccessRefusedNotice';
import { CalendarLinkForm } from './CalendarLinkForm';
import { CalendarReadsList } from './CalendarReadsList';
import { CALENDAR_CONNECT_COPY } from './calendarConnectCopy';
import { connectMacCalendars } from './connectMacCalendars';
import { useCalendarAccess } from './hooks/useCalendarAccess';

type Props = {
  readonly isMacOffered: boolean;
  readonly onConnected?: () => void;
};

export const CalendarConnectActions = ({ isMacOffered, onConnected }: Props) => {
  const { access, setAccess } = useCalendarAccess({ isMac: isMacOffered });
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const isMacShown = isMacOffered && access !== 'unsupported' && access !== 'restricted';
  const refused = access === 'denied' || access === 'restricted' ? access : null;

  const connectMac = async (): Promise<void> => {
    setIsAsking(true);
    setError(null);
    try {
      const outcome = await connectMacCalendars({ nowMs: Date.now() });
      if (outcome.kind === 'refused') {
        setAccess(outcome.access);
        return;
      }
      if (outcome.kind === 'failed') {
        setError(outcome.message);
        return;
      }
      onConnected?.();
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {isMacShown ? (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              isBusy={isAsking}
              busyLabel="Asking"
              onClick={() => void connectMac()}
            >
              {error === null ? "Use this Mac's calendars" : 'Retry'}
            </Button>
            <span className="min-w-0 text-meta text-faint-foreground">
              {CALENDAR_CONNECT_COPY.eventkit.hint}
            </span>
          </div>
          <CalendarReadsList kind="eventkit" />
        </div>
      ) : null}
      {refused === null ? null : <AccessRefusedNotice access={refused} />}
      {error === null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title="Couldn't connect the calendars on this Mac."
          body={error}
        />
      )}
      {isLinkOpen ? (
        <CalendarLinkForm
          onConnected={() => {
            setIsLinkOpen(false);
            onConnected?.();
          }}
          onCancel={() => setIsLinkOpen(false)}
        />
      ) : (
        <div className="flex">
          <Button variant="quiet" onClick={() => setIsLinkOpen(true)}>
            <Plus size={ICON_SIZE.control} aria-hidden />
            Add a calendar link
          </Button>
        </div>
      )}
    </div>
  );
};
