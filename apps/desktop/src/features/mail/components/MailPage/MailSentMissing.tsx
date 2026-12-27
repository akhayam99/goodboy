import type { MailAccountId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Props = {
  readonly accountIds: ReadonlyArray<MailAccountId>;
};

export const MailSentMissing = ({ accountIds }: Props) => {
  const address = useAppStore(
    (state) => state.mailAccounts?.find((account) => account.id === accountIds[0])?.address,
  );
  if (accountIds.length === 0) {
    return null;
  }
  const whose =
    accountIds.length === 1 ? (address ?? 'a mailbox') : `${accountIds.length} mailboxes`;
  return (
    <p role="status" className="text-meta break-words text-muted-foreground">
      {`Sent mail of ${whose} isn't here. The next read asks again.`}
    </p>
  );
};
