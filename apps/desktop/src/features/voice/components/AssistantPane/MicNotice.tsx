import { Button, Notice } from '@goodboy/ui';
import type { VoiceMic } from '../../../../store/slices/voice/state';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { DownloadNotice } from './DownloadNotice';

type Props = {
  readonly mic: VoiceMic;
};

const SETTINGS_KEY = 'voice-privacy-settings';

const openMicrophoneSettings = async (): Promise<void> => {
  try {
    await invokeCommand<void>('open_privacy_settings', { pane: 'microphone' });
  } catch (error: unknown) {
    void useAppStore.getState().reportError({
      title: "Couldn't open System Settings",
      error,
      recovery: NOTHING_CHANGED,
      coalesceKey: SETTINGS_KEY,
    });
  }
};

export const MicNotice = ({ mic }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  if (mic === 'blocked') {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="status"
        title="macOS is blocking the microphone. Allow it in System Settings, Privacy, Microphone."
        body="Typing works now."
        actions={
          <Button
            variant="secondary"
            size="sm"
            isBusy={pendingKeys.has(SETTINGS_KEY)}
            onClick={() => {
              void run({
                key: SETTINGS_KEY,
                failureTitle: "Couldn't open System Settings",
                task: openMicrophoneSettings,
              });
            }}
          >
            {NAMES.openSystemSettings}
          </Button>
        }
      />
    );
  }
  if (mic === 'downloading') {
    return <DownloadNotice />;
  }
  return null;
};
