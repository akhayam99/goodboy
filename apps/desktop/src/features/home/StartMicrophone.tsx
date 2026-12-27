import { IconButton } from '@goodboy/ui';
import { Microphone } from '@goodboy/ui/icons';
import { useAppStore } from '../../store';
import { holdMicrophone } from '../voice/holdMicrophone';

type Props = {
  readonly onWrite: () => void;
};

export const StartMicrophone = ({ onWrite }: Props) => {
  const isBlocked = useAppStore((state) => state.voiceMic === 'blocked');
  if (isBlocked) {
    return null;
  }
  return (
    <IconButton
      icon={Microphone}
      label="Hold to dictate"
      variant="ghost"
      data-start-microphone=""
      onMouseDown={(event) => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        onWrite();
        holdMicrophone();
      }}
      onClick={onWrite}
    />
  );
};
