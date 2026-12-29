import { useId, useState } from 'react';
import type { IntegrationCredential, IntegrationCredentialId } from '@goodboy/types';
import { Button, FieldError, IconButton, formatError } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { computerWord } from '../../../shared/platform/computerWord';

type Props = {
  readonly accounts: ReadonlyArray<IntegrationCredential>;
  readonly noun: string;
  readonly onUse: (credential: IntegrationCredential) => void;
  readonly onMakeNew: () => void;
};

type ForgetParams = {
  readonly credentialId: IntegrationCredentialId;
};

export const SavedAccounts = ({ accounts, noun, onUse, onMakeNew }: Props) => {
  const forgetIntegrationCredential = useAppStore((state) => state.forgetIntegrationCredential);
  const [error, setError] = useState<string | null>(null);
  const [forgettingId, setForgettingId] = useState<IntegrationCredentialId | null>(null);
  const errorId = useId();

  const forget = async ({ credentialId }: ForgetParams): Promise<void> => {
    setError(null);
    setForgettingId(credentialId);
    try {
      await forgetIntegrationCredential({ credentialId });
    } catch (failure) {
      setError(formatError(failure));
    } finally {
      setForgettingId(null);
    }
  };

  return (
    <div className="flex min-w-0 flex-col items-start gap-tight">
      <ul
        aria-label={`Accounts on this ${computerWord()}`}
        className="flex w-full min-w-0 flex-col gap-1"
      >
        {accounts.map((account, index) => (
          <li key={account.id} className="flex min-w-0 items-center gap-tight">
            <Button
              size="sm"
              variant={index === 0 ? 'primary' : 'secondary'}
              onClick={() => onUse(account)}
            >
              Use {account.label}
            </Button>
            <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
              {account.account}
            </span>
            <IconButton
              icon={Trash2}
              label={`Forget ${account.label}`}
              busy={forgettingId === account.id}
              onClick={() => void forget({ credentialId: account.id })}
            />
          </li>
        ))}
      </ul>
      <FieldError id={errorId} error={error} />
      <Button size="sm" variant="quiet" isFlush onClick={onMakeNew}>
        Use another {noun}
      </Button>
    </div>
  );
};
