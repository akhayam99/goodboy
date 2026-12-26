import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../store';
import type { FolderWriter } from '../../store/slices/folder-writes/folderWriter';
import { stopWriterLabel } from '../../store/slices/folder-writes/stopWriterLabel';

type Props = {
  readonly writer: FolderWriter;
  readonly onStopped?: () => void;
};

export const StopWriterButton = ({ writer, onStopped }: Props) => {
  const cancelCurrentTurn = useAppStore((state) => state.cancelCurrentTurn);
  const [isStopping, setIsStopping] = useState(false);
  const stop = (): void => {
    setIsStopping(true);
    void cancelCurrentTurn(writer.sessionId, writer.agentId, 'user')
      .then(onStopped)
      .finally(() => setIsStopping(false));
  };
  return (
    <Button size="xs" variant="ghost" isBusy={isStopping} onClick={stop}>
      {stopWriterLabel({ writer })}
    </Button>
  );
};
