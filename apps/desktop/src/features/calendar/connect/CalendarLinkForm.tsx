import { useState } from 'react';
import { Button, FormActions } from '@goodboy/ui';
import { CalendarLinkFields } from './CalendarLinkFields';
import { CalendarReadsList } from './CalendarReadsList';
import { CALENDAR_CONNECT_COPY } from './calendarConnectCopy';
import { calendarLinkErrorOf } from './calendarLinkErrorOf';
import { connectCalendarLink } from './connectCalendarLink';

type Props = {
  readonly onConnected: () => void;
  readonly onCancel: () => void;
};

export const CalendarLinkForm = ({ onConnected, onCancel }: Props) => {
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const connect = async (): Promise<void> => {
    const invalid = calendarLinkErrorOf({ url });
    setLinkError(invalid);
    setError(null);
    if (invalid !== null) {
      return;
    }
    setIsBusy(true);
    try {
      const outcome = await connectCalendarLink({ label, url, nowMs: Date.now() });
      if (outcome.kind === 'failed') {
        setError(outcome.message);
        return;
      }
      onConnected();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <form
      aria-label="Add a calendar link"
      className="flex min-w-0 flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void connect();
      }}
    >
      <CalendarLinkFields
        url={url}
        label={label}
        error={linkError}
        isDisabled={isBusy}
        onUrlChange={(next) => {
          setUrl(next);
          setLinkError(null);
        }}
        onLabelChange={setLabel}
      />
      <CalendarReadsList kind="ics" />
      <FormActions
        leading={
          <span className="text-meta text-faint-foreground">
            {CALENDAR_CONNECT_COPY.ics.actionHint}
          </span>
        }
        error={error}
      >
        <Button type="button" variant="quiet" disabled={isBusy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isBusy={isBusy} busyLabel="Connecting">
          {error === null ? 'Connect calendar' : 'Retry'}
        </Button>
      </FormActions>
    </form>
  );
};
