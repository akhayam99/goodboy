import { useEffect } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { MailAccounts } from '../../../mail/connect/MailAccounts';
import { AccountsSection } from './AccountsSection';
import { MailRow } from './MailRow';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

export const MailRows = ({ workspaceId }: Props) => {
  const accounts = useAppStore((state) => state.mailAccounts);

  useEffect(() => {
    void useAppStore.getState().loadMailAccounts();
  }, []);

  if (accounts === null) {
    return null;
  }
  if (accounts.length === 0) {
    return (
      <AccountsSection id="mail" label="Mail" rows={null}>
        <MailAccounts workspaceId={workspaceId} />
      </AccountsSection>
    );
  }
  return (
    <AccountsSection
      id="mail"
      label="Mail"
      rows={accounts.map((account) => (
        <MailRow key={account.id} account={account} workspaceId={workspaceId} />
      ))}
    />
  );
};
