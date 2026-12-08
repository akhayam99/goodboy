import { useState } from 'react';
import type { CalendarAccessState } from '@goodboy/types';
import { Button, Notice, formatError } from '@goodboy/ui';
import { calendarCommands } from './calendarCommands';

type Props = {
  readonly access: Extract<CalendarAccessState, 'denied' | 'restricted'>;
};

export const AccessRefusedNotice = ({ access }: Props) => {
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openSettings = async (): Promise<void> => {
    setIsOpening(true);
    setError(null);
    try {
      await calendarCommands.openPrivacySettings();
    } catch (failure) {
      setError(formatError(failure));
    } finally {
      setIsOpening(false);
    }
  };

  if (access === 'restricted') {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="status"
        title="Calendar access is blocked on this Mac."
        body="A device profile blocks it. Connect a calendar link instead."
      />
    );
  }
  return (
    <Notice
      tone="warning"
      placement="inline"
      role="status"
      title="Calendar access is off"
      body="Allow Goodboy in System Settings, Privacy and Security."
      detail={error}
      actions={
        <Button
          size="sm"
          variant="secondary"
          isBusy={isOpening}
          busyLabel="Opening"
          onClick={() => void openSettings()}
        >
          Open System Settings
        </Button>
      }
    />
  );
};
