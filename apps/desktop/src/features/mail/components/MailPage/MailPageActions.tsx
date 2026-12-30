import type { WorkspaceId } from '@goodboy/types';
import { IconButton, RefreshIconButton } from '@goodboy/ui';
import { Search } from '@goodboy/ui/icons';
import { MailAccountsButton } from '../../connect/MailAccountsButton';
import type { MailInboxRead } from '../../hooks/useMailInbox';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly read: Pick<MailInboxRead, 'shownCount' | 'isAsking' | 'reload'>;
  readonly isSearching: boolean;
  readonly onToggleSearch: () => void;
};

export const MailPageActions = ({ workspaceId, read, isSearching, onToggleSearch }: Props) => (
  <>
    {read.shownCount > 0 ? (
      <RefreshIconButton
        label="Refresh mail"
        isLoading={read.isAsking}
        onClick={() => void read.reload()}
      />
    ) : null}
    <IconButton
      icon={Search}
      label="Search mail"
      aria-expanded={isSearching}
      onClick={onToggleSearch}
    />
    <MailAccountsButton workspaceId={workspaceId} />
  </>
);
