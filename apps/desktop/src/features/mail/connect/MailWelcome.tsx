import type { WorkspaceId } from '@goodboy/types';
import { Button, cn } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../store';
import { countNoun } from '../../../shared/utils/countNoun';
import { MailAccountSwitch } from './MailAccountSwitch';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const SHORT_LIST = 3;

export const MailWelcome = ({ workspaceId }: Props) => {
  const isNew = useAppStore((state) => state.mailWelcomes.includes(workspaceId));
  const accounts = useAppStore(
    useShallow((state) => (state.mailAccounts ?? []).filter((account) => account.source === 'mac')),
  );
  if (!isNew || accounts.length === 0) {
    return null;
  }
  const isLong = accounts.length > SHORT_LIST;
  return (
    <section
      aria-label="Accounts of this Mac"
      className={cn('flex min-w-0 flex-col gap-default', !isLong && 'max-w-120')}
    >
      <div className="flex min-w-0 items-start justify-between gap-default">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-ui text-foreground">
            {`Connected ${countNoun({ count: accounts.length, one: 'account', many: 'accounts' })}`}
          </h2>
          <p className="text-meta text-muted-foreground">
            Switch off any you don't want here. They stay in Mail accounts.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => useAppStore.getState().dismissMailWelcome({ workspaceId })}
        >
          Done
        </Button>
      </div>
      <ul
        className={cn(
          'grid min-w-0 gap-x-section gap-y-tight',
          isLong ? 'grid-cols-2 @max-[720px]:grid-cols-1' : 'grid-cols-1',
        )}
      >
        {accounts.map((account) => (
          <li key={account.id} className="flex min-w-0 items-center justify-between gap-default">
            <span className="min-w-0 truncate text-ui text-foreground" title={account.address}>
              {account.address}
            </span>
            <MailAccountSwitch account={account} workspaceId={workspaceId} />
          </li>
        ))}
      </ul>
    </section>
  );
};
