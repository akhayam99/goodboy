import { useCallback, useEffect, useRef } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { hearTranscript } from '../../hearTranscript';
import { listenVoiceEvents } from '../../listenVoiceEvents';
import { recheckMicPermission } from '../../recheckMicPermission';
import type { FaultParams } from '../../talkHoldOf';
import { vocabularyOf } from '../../vocabularyOf';
import { voiceFaultOf } from '../../voiceFaultOf';
import { voiceTalkPort } from '../../voiceTalkPort';
import { useVoicePorts } from '../useVoicePorts';
import { useVoiceTalkKey } from '../useVoiceTalkKey';

const FALLBACK_WINDOW = 'main';

const windowLabelOf = (): string =>
  isTauriRuntime() ? getCurrentWebviewWindow().label : FALLBACK_WINDOW;

const abortListening = (): void => {
  voiceTalkPort.hold?.abort();
  useAppStore.getState().voiceForgetHeard();
};

const recheckOnFocus = (): void => {
  void recheckMicPermission({ getState: useAppStore.getState });
};

export const useVoiceControl = (): void => {
  const language = useAppStore((state) => state.voiceLanguage.choice);
  const isListening = useAppStore((state) => state.voiceMic === 'listening');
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

  useEscapeLayer(abortListening, isListening);

  useEffect(() => {
    void useAppStore.getState().loadVoiceHistory();
    void useAppStore.getState().loadVoiceLanguage();
  }, []);

  useEffect(() => {
    window.addEventListener('focus', recheckOnFocus);
    return () => window.removeEventListener('focus', recheckOnFocus);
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
      onLevel: ({ level }) => useAppStore.getState().setVoiceLevel({ level }),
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
