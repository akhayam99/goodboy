import { Button } from '@goodboy/ui';
import { usePendingAction } from '../../../shared/hooks/usePendingAction';
import { NAMES } from '../../../shared/utils/names';
import { openMicrophoneSettings } from '../openMicrophoneSettings';

const KEY = 'voice-privacy-settings';

export const MicSettingsButton = () => {
  const { pendingKeys, run } = usePendingAction();
  return (
    <Button
      variant="secondary"
      size="sm"
      isBusy={pendingKeys.has(KEY)}
      onClick={() => {
        void run({
          key: KEY,
          failureTitle: "Couldn't open System Settings",
          task: openMicrophoneSettings,
        });
      }}
    >
      {NAMES.openSystemSettings}
    </Button>
  );
};
