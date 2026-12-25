import { invokeCommand } from '../../shared/lib/invokeCommand';
import { useAppStore } from '../../store';
import { NOTHING_CHANGED } from '../../store/slices/notifications/errorRecovery';

export const openMicrophoneSettings = async (): Promise<void> => {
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
