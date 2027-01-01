import { useEffect, useState } from 'react';
import type { MailAccountId, WorkspaceId } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../store';
import { MailAccounts } from '../../../mail/connect/MailAccounts';
import { MailAccountRow } from '../../../mail/connect/MailAccountRow';
import { connectedStateOf } from '../../model/connectedStateOf';
import { AccountListRow } from './AccountListRow';
import { AccountsSection } from './AccountsSection';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

export const MailRows = ({ workspaceId }: Props) => {
  const accounts = useAppStore((state) => state.mailAccounts);
  const [openId, setOpenId] = useState<MailAccountId | null>(null);
  const Icon = CONCEPT_ICONS.mail;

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
        <AccountListRow
          key={account.id}
          id={account.id}
          glyph={<Icon size={ICON_SIZE.control} aria-hidden />}
          name={account.address}
          detail={account.host}
          state={connectedStateOf()}
          under={
            openId === account.id ? (
              <ul>
                <MailAccountRow account={account} workspaceId={workspaceId} onGuide={null} />
              </ul>
            ) : null
          }
          onOpen={() => setOpenId(openId === account.id ? null : account.id)}
        />
      ))}
    />
  );
};
