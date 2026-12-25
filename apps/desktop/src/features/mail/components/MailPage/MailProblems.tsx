import type { MailFailureKind, WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { useAppStore } from '../../../../store';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly now: number;
  readonly onRetry: () => Promise<void>;
};

const REASONS = {
  sign_in_refused: 'The server refused the password. Disconnect it and connect it again.',
  host_refused: "Goodboy can't connect to this server.",
  network: 'You look offline, or the server is not reachable.',
  timeout: 'The server took too long to answer.',
  keychain: "Goodboy can't read the password from the system password store.",
  refused: 'The server refused the request.',
  failed: 'Something went wrong while reading it.',
} as const satisfies Record<MailFailureKind, string>;

export const MailProblems = ({ workspaceId, now, onRetry }: Props) => {
  const inbox = useAppStore((state) => state.mailInboxes[workspaceId]);
  const accounts = useAppStore((state) => state.mailAccounts);
  const failures = inbox?.list?.failedAccounts ?? [];
  const retry = (
    <Button variant="secondary" onClick={() => void onRetry()}>
      Retry
    </Button>
  );
  if (failures.length === 0 && (inbox?.error ?? null) === null) {
    return null;
  }
  const readAt = inbox?.readAt ?? null;
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {inbox?.error == null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title="Couldn't read your mail"
          body={
            readAt === null
              ? inbox.error
              : `This list is from ${formatAge({ from: readAt, now })}. ${inbox.error}`
          }
          actions={retry}
        />
      )}
      {failures.map((failure) => (
        <Notice
          key={failure.accountId}
          tone="warning"
          placement="inline"
          role="status"
          title={`Couldn't read ${
            accounts?.find((account) => account.id === failure.accountId)?.address ?? 'a mailbox'
          }`}
          body={REASONS[failure.kind]}
          actions={retry}
        />
      ))}
    </div>
  );
};
