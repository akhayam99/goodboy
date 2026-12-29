import type { WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { useAppStore } from '../../../store';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const COMING = 'The last 30 days come in now.';
const MOVED = 'Now read without the Mail app.';

export const MailConnectedNote = ({ workspaceId }: Props) => {
  const connected = useAppStore((state) => state.mailConnected[workspaceId]);
  const address = useAppStore(
    (state) => state.mailAccounts?.find(({ id }) => id === connected?.accountId)?.address ?? null,
  );
  if (connected === undefined || address === null) {
    return null;
  }
  return (
    <Notice
      tone="success"
      placement="inline"
      title={`${address} is connected`}
      body={connected.wasOnMac ? MOVED : COMING}
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => useAppStore.getState().dismissMailConnected({ workspaceId })}
        >
          Done
        </Button>
      }
    />
  );
};
