import { useState } from 'react';
import type { CalendarAccessState } from '@goodboy/types';
import { Button, FieldError, Notice, formatError } from '@goodboy/ui';
import { CONTACTS_LINE } from '../../../meetings/copy/contactsLine';
import { guestPhotoCommands } from '../../guestPhotoCommands';

type Props = {
  readonly access: CalendarAccessState | null;
  readonly isEnabled: boolean;
  readonly isAsking: boolean;
  readonly error: string | null;
  readonly onAsk: () => void;
  readonly onHide: () => void;
  readonly onRetry: () => void;
};

type AskParams = Pick<Props, 'access' | 'isEnabled'>;

const isAskShown = ({ access, isEnabled }: AskParams): boolean => {
  if (isEnabled) {
    return access === 'not-determined';
  }
  return access === 'not-determined' || access === 'granted' || access === 'denied';
};

export const ContactPhotosAsk = ({
  access,
  isEnabled,
  isAsking,
  error,
  onAsk,
  onHide,
  onRetry,
}: Props) => {
  const [isOpening, setIsOpening] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);

  const openSettings = async (): Promise<void> => {
    setIsOpening(true);
    setOpenError(null);
    try {
      await guestPhotoCommands.openPrivacySettings();
    } catch (failure) {
      setOpenError(formatError(failure));
    } finally {
      setIsOpening(false);
    }
  };

  if (isAskShown({ access, isEnabled })) {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-meta text-muted-foreground">{CONTACTS_LINE}</p>
        <div>
          <Button
            size="sm"
            variant="secondary"
            isBusy={isAsking}
            busyLabel="Asking"
            onClick={onAsk}
          >
            Show photos from Contacts
          </Button>
        </div>
        <FieldError id="contact-photos-error" error={error} />
      </div>
    );
  }
  if (!isEnabled) {
    return null;
  }
  if (access === 'denied') {
    return (
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title="macOS kept Contacts access off."
        body="Turn on Goodboy under Privacy and Security, Contacts."
        detail={openError}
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
  }
  if (access === 'restricted') {
    return (
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title="Contacts access is blocked on this Mac."
        body="A device profile blocks it. Initials stay."
      />
    );
  }
  if (access !== 'granted') {
    return null;
  }
  if (error !== null) {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="alert"
        title="Photos did not load from Contacts."
        detail={error}
        actions={
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    );
  }
  return (
    <div>
      <Button size="sm" variant="ghost" onClick={onHide}>
        Hide photos from Contacts
      </Button>
    </div>
  );
};
