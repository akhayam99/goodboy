import { useEffect, useRef, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { ListGridLine } from '@goodboy/ui';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../../store';
import { isToolConnected } from '../../../../connect/isToolConnected';
import { ToolDoor } from '../../../../connect/ToolDoor';
import type { LookupStatus } from '../../../../integrations/issueCode/lookupCopy';

type Props = {
  readonly status: LookupStatus;
  readonly workspaceId: WorkspaceId;
  readonly retryAt?: number | null;
  readonly onRetry: () => void;
};

type CountdownParams = {
  readonly target: number | null | undefined;
};

const useCountdownSeconds = ({ target }: CountdownParams): number | null => {
  const now = useNow(1_000, target != null);
  return target == null ? null : Math.max(0, Math.ceil((target - now) / 1000));
};

export const LookupStatusRow = ({ status, workspaceId, retryAt, onRetry }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const secondsLeft = useCountdownSeconds({ target: retryAt });
  const tool = status.action?.kind === 'connect' ? status.action.provider : null;
  const isConnected = useAppStore(
    (state) => tool !== null && isToolConnected({ state, workspaceId, tool }),
  );
  const [wasConnected] = useState(isConnected);
  const isNowConnected = isOpen && isConnected && !wasConnected;

  const latestRetry = useRef(onRetry);
  latestRetry.current = onRetry;
  useEffect(() => {
    if (isNowConnected) {
      latestRetry.current();
    }
  }, [isNowConnected]);

  if (status.action === null) {
    return <ListGridLine>{status.text}</ListGridLine>;
  }
  if (isOpen && tool !== null) {
    const again = () => {
      setIsOpen(false);
      onRetry();
    };
    return (
      <li className="col-span-full min-w-0 p-tight">
        <ToolDoor workspaceId={workspaceId} tool={tool} onDone={again} onClose={again} />
      </li>
    );
  }
  const text =
    secondsLeft === null ? `${status.text} ${status.action.label}` : `Retrying in ${secondsLeft}s`;
  return (
    <ListGridLine onClick={tool === null ? onRetry : () => setIsOpen(true)}>{text}</ListGridLine>
  );
};
