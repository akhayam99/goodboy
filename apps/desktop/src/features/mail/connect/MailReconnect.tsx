import type { WorkspaceId } from '@goodboy/types';
import { useMailMacWay } from '../hooks/useMailMacWay';
import { MailConnectGuide } from './MailConnectGuide';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onConnected: () => void;
};

export const MailReconnect = ({ workspaceId, onConnected }: Props) => {
  const { way } = useMailMacWay();
  return <MailConnectGuide workspaceId={workspaceId} way={way} isFlat onConnected={onConnected} />;
};
