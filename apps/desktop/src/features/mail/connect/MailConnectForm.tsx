import type { WorkspaceId } from '@goodboy/types';
import { Button, FieldError, Input } from '@goodboy/ui';
import { useId, useRef, useState } from 'react';
import { useAppStore } from '../../../store';
import { mailConnectErrorOf } from './mailConnectErrorOf';
import { mailHostOf } from './mailHostOf';
import { MailPasswordHelp } from './MailPasswordHelp';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onConnected?: () => void;
  readonly submitVariant?: 'primary' | 'secondary';
};

const PORT = 993;

export const MailConnectForm = ({ workspaceId, onConnected, submitVariant = 'primary' }: Props) => {
  const [address, setAddress] = useState('');
  const [typedHost, setTypedHost] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const password = useRef<HTMLInputElement>(null);
  const id = useId();
  const host = typedHost ?? mailHostOf({ address });
  const isComplete = address.includes('@') && host.trim() !== '' && hasPassword;

  const connect = async (): Promise<void> => {
    const field = password.current;
    if (field === null || !isComplete || isBusy) {
      return;
    }
    const secret = field.value;
    field.value = '';
    setHasPassword(false);
    setIsBusy(true);
    setError(null);
    const outcome = await useAppStore.getState().connectMailAccount({
      workspaceId,
      request: { address, host: host.trim(), port: PORT, password: secret },
    });
    setIsBusy(false);
    if (!outcome.isOk) {
      setError(mailConnectErrorOf({ outcome }));
      return;
    }
    setAddress('');
    setTypedHost(null);
    onConnected?.();
  };

  return (
    <form
      aria-label="Connect a mailbox"
      className="flex min-w-0 flex-col gap-default"
      onSubmit={(event) => {
        event.preventDefault();
        void connect();
      }}
    >
      <label htmlFor={`${id}-address`} className="flex min-w-0 flex-col gap-1">
        <span className="text-ui text-foreground">Address</span>
        <Input
          id={`${id}-address`}
          size="md"
          type="email"
          autoComplete="off"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
        />
      </label>
      <label htmlFor={`${id}-password`} className="flex min-w-0 flex-col gap-1">
        <span className="text-ui text-foreground">App password</span>
        <Input
          id={`${id}-password`}
          ref={password}
          size="md"
          type="password"
          autoComplete="off"
          onChange={(event) => setHasPassword(event.target.value !== '')}
        />
      </label>
      <label htmlFor={`${id}-host`} className="flex min-w-0 flex-col gap-1">
        <span className="text-ui text-foreground">IMAP server</span>
        <Input
          id={`${id}-host`}
          size="md"
          autoComplete="off"
          value={host}
          onChange={(event) => setTypedHost(event.target.value)}
        />
      </label>
      <MailPasswordHelp />
      <FieldError id={`${id}-error`} error={error} />
      <div className="flex min-w-0 justify-end">
        <Button
          type="submit"
          variant={submitVariant}
          isBusy={isBusy}
          busyLabel="Connecting"
          disabled={!isComplete}
        >
          Connect mailbox
        </Button>
      </div>
    </form>
  );
};
