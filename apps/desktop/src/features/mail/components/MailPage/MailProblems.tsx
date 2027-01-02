import type { WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { withFullStopOf } from '../../../auto/chat/withFullStopOf';
import { MailMacSettingsButton } from '../../connect/MailMacSettingsButton';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { useAppStore } from '../../../../store';
import { MAIL_NEXT_TRY } from '../../mailNextTry';
import { mailProblemOf } from '../../mailProblemOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly now: number;
  readonly isReading: boolean;
  readonly onRetry: () => Promise<void>;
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
  const listedAt = inbox?.list?.listedAt ?? null;
  const cause = `${withFullStopOf({ text: inbox?.error ?? '' })} ${MAIL_NEXT_TRY}`;
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {inbox?.error == null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title="Couldn't read your mail"
          body={
            listedAt === null
              ? cause
              : `This list is from ${formatAge({ from: listedAt, now })}. ${cause}`
          }
          actions={retry}
        />
      )}
      {failures.map((failure) => {
        const account = accounts?.find((entry) => entry.id === failure.accountId);
        return (
          <Notice
            key={failure.accountId}
            tone="warning"
            placement="inline"
            role="status"
            title={`Couldn't read ${account?.address ?? 'a mailbox'}`}
            body={mailProblemOf({ failure, source: account?.source ?? 'imap' })}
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
        );
      })}
    </div>
  );
};
