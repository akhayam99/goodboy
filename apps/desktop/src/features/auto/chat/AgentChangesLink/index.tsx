import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { openLens } from '../../../session/openLens';
import { folderChangesOf } from '../folderChangesOf';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
};

export const AgentChangesLink = ({ sessionId, delegation }: Props) => {
  const selectSessionFileVersionPath = useAppStore((state) => state.selectSessionFileVersionPath);
  const changes = folderChangesOf({ delegation });
  if (changes === null) {
    return null;
  }
  const { label, changeKey } = changes;
  const onOpen = () => {
    if (changeKey !== null) {
      selectSessionFileVersionPath({ sessionId, relativePath: changeKey });
    }
    openLens({ sessionId, lens: 'files' });
  };
  return (
    <Button
      variant="fact"
      size="xs"
      isFlush
      className="shrink-0"
      aria-label={`Open ${label}`}
      onClick={onOpen}
    >
      {label}
    </Button>
  );
};
