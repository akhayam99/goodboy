import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { goneProjectIdOf } from './goneProjectIdOf';

type Props = Readonly<{
  message: string | null;
  size: 'xs' | 'sm';
  variant: 'secondary' | 'quiet';
}>;

export const ChooseFolderAction = ({ message, size, variant }: Props) => {
  const projectId = useAppStore((state) => goneProjectIdOf({ state, message }));
  const chooseProjectFolder = useAppStore((state) => state.chooseProjectFolder);
  const reportError = useAppStore((state) => state.reportError);
  const [isChoosing, setIsChoosing] = useState(false);
  if (projectId === null) {
    return null;
  }
  const choose = async () => {
    setIsChoosing(true);
    try {
      await chooseProjectFolder({ projectId });
    } catch (error) {
      void reportError({ recovery: CHECK_STATE, title: "Couldn't choose the folder", error });
    } finally {
      setIsChoosing(false);
    }
  };
  return (
    <Button size={size} variant={variant} isBusy={isChoosing} onClick={() => void choose()}>
      {folderPlaceCopy.chooseFolder}
    </Button>
  );
};
