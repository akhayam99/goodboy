import { Button, Notice } from '@goodboy/ui';
import type { VoiceMic } from '../../../../store/slices/voice/state';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly mic: VoiceMic;
};

const openMicrophoneSettings = async (): Promise<void> => {
  try {
    await invokeCommand<void>('open_privacy_settings', { pane: 'microphone' });
  } catch (error: unknown) {
    void useAppStore.getState().reportError({
      title: "Couldn't open System Settings",
      error,
      recovery: NOTHING_CHANGED,
      coalesceKey: 'voice-privacy-settings',
    });
  }
};

export const MicNotice = ({ mic }: Props) => {
  if (mic === 'blocked') {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="status"
        title="Goodboy cannot hear you. Allow the microphone in System Settings, Privacy, Microphone."
        body="Typing works now."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void openMicrophoneSettings()}>
            {NAMES.openSystemSettings}
          </Button>
        }
      />
    );
  }
  if (mic === 'downloading') {
    return (
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title="The speech model is downloading, so the microphone waits."
        body="Typing works now."
      />
    );
  }
  return null;
};
