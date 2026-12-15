import { useCallback, useEffect, useRef } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { useAppStore } from '../../../../store';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { hearTranscript } from '../../hearTranscript';
import { listenVoiceEvents } from '../../listenVoiceEvents';
import type { FaultParams } from '../../talkHoldOf';
import { vocabularyOf } from '../../vocabularyOf';
import { voiceFaultOf } from '../../voiceFaultOf';
import { useVoicePorts } from '../useVoicePorts';
import { useVoiceTalkKey } from '../useVoiceTalkKey';

const FALLBACK_WINDOW = 'main';

const windowLabelOf = (): string =>
  isTauriRuntime() ? getCurrentWebviewWindow().label : FALLBACK_WINDOW;

export const useVoiceControl = (): void => {
  const language = useAppStore((state) => state.voiceLanguage.choice);
  const ports = useVoicePorts();
  const portsRef = useRef(ports);
  portsRef.current = ports;

  const getVocabulary = useCallback(() => vocabularyOf({ state: useAppStore.getState() }), []);

  const onPress = useCallback(() => {
    openDestination({ id: 'voice' });
    useAppStore.getState().voiceListen({ captureId: null });
  }, []);

  const onFault = useCallback(({ error }: FaultParams) => {
    const fault = voiceFaultOf({ kind: error.kind, message: error.message });
    const state = useAppStore.getState();
    if (fault.kind === 'quiet') {
      return;
    }
    if (fault.kind === 'mic') {
      state.voiceForgetHeard();
      state.setVoiceMic({ mic: fault.mic });
      return;
    }
    state.voiceHearFailed({ error: fault.error });
  }, []);

  useVoiceTalkKey({
    windowLabel: windowLabelOf(),
    language,
    getVocabulary,
    isEnabled: true,
    onPress,
    onFault,
  });

  useEffect(() => {
    void useAppStore.getState().loadVoiceHistory();
  }, []);

  useEffect(() => {
    let stop: (() => void) | null = null;
    let isGone = false;
    void listenVoiceEvents({
      onTranscript: ({ transcript }) =>
        void hearTranscript({
          transcript,
          getState: useAppStore.getState,
          ports: portsRef.current,
        }),
      onMic: ({ state }) => useAppStore.getState().setVoiceMic({ mic: state }),
    }).then((teardown) => {
      if (isGone) {
        teardown();
        return;
      }
      stop = teardown;
    });
    return () => {
      isGone = true;
      stop?.();
    };
  }, []);
};
