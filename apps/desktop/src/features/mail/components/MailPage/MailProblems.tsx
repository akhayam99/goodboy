import type { MailFailureKind, WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { MAIL_MAC_COPY } from '../../connect/mailMacCopy';
import { MailMacSettingsButton } from '../../connect/MailMacSettingsButton';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { useAppStore } from '../../../../store';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly now: number;
  readonly isReading: boolean;
  readonly onRetry: () => Promise<void>;
};

const REASONS: Readonly<Partial<Record<MailFailureKind, string>>> = {
  sign_in_refused: 'The server refused the password. Disconnect it and connect it again.',
  host_refused: "Can't connect to this server.",
  network: 'You look offline, or the server is unreachable.',
  timeout: 'The server took too long to answer.',
  refused: 'The server refused the request.',
  mac_denied: "macOS doesn't let Goodboy Mail use Mail. Turn it on in System Settings.",
  mac_unchecked: MAIL_MAC_COPY.unchecked,
  mac_exposed: `${MAIL_MAC_COPY.exposedTitle} ${MAIL_MAC_COPY.exposedBody}`,
  mac_mail: "Mail didn't answer. It may still be bringing in your mail.",
  mac_closed: 'Mail is closed on this Mac. Retry opens it.',
  mac_gone:
    'This account is off or gone in Mail. Turn it on there, or disconnect it in Mail accounts.',
};

export const MailProblems = ({ workspaceId, now, isReading, onRetry }: Props) => {
  const inbox = useAppStore((state) => state.mailInboxes[workspaceId]);
  const accounts = useAppStore((state) => state.mailAccounts);
  const failures = inbox?.list?.failedAccounts ?? [];
  const { pressedKey, press } = usePressed();
  const retry = (
    <Button
      variant="secondary"
      isBusy={isReading || pressedKey === 'retry'}
      busyLabel="Retrying"
      onClick={() => void press({ key: 'retry', task: onRetry })}
    >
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
          body={REASONS[failure.kind] ?? failure.message}
          actions={
            failure.kind === 'mac_denied' || failure.kind === 'mac_exposed' ? (
              <>
                <MailMacSettingsButton
                  pane="automation"
                  label="Open System Settings"
                  emphasis="secondary"
                />
                {retry}
              </>
            ) : (
              retry
            )
          }
        />
      ))}
    </div>
  );
};
