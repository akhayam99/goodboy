import { useCallback, useEffect, useRef } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { formatError, useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useCopyText } from '../../../../shared/hooks/useCopyText';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import type { ActionEnv } from '../../../actions/types';
import { beginDictation } from '../../beginDictation';
import { cancelDictation } from '../../cancelDictation';
import type { DictationTarget } from '../../../../shared/dictation/dictationTypes';
import { hearTranscript } from '../../hearTranscript';
import { listenVoiceEvents } from '../../listenVoiceEvents';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { recheckMicPermission } from '../../recheckMicPermission';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { planHereOf } from '../../planHereOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { toggleAssistant } from '../../toggleAssistant';
import type { FaultParams } from '../../talkHoldOf';
import { warmSpeechEngine } from '../../warmSpeechEngine';
import { offeredLanguagesOf } from '../../offeredLanguagesOf';
import { vocabularyOf } from '../../vocabularyOf';
import { voiceFaultOf } from '../../voiceFaultOf';
import { voiceTalkPort } from '../../voiceTalkPort';
import { useVoiceSpare } from '../useVoiceSpare';
import { useVoiceTalkKey } from '../useVoiceTalkKey';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';

const FALLBACK_WINDOW = 'main';

const windowLabelOf = (): string =>
  isTauriRuntime() ? getCurrentWebviewWindow().label : FALLBACK_WINDOW;

const abortListening = (): void => {
  voiceTalkPort.hold?.abort();
  cancelDictation({ getState: useAppStore.getState });
  useAppStore.getState().voiceForgetHeard();
};

type DictateParams = {
  readonly target: DictationTarget;
};

const startDictation = ({ target }: DictateParams): void =>
  beginDictation({ target, getState: useAppStore.getState });

const recheckOnFocus = (): void => {
  void recheckMicPermission({ getState: useAppStore.getState });
};

export const useVoiceControl = (): void => {
  const language = useAppStore((state) => state.voiceLanguage.choice);
  const isListening = useAppStore((state) => state.voiceMic === 'listening');
  useVoiceSpare();
  const showToast = useShowToast();
  const copyText = useCopyText();
  const env: ActionEnv = {
    getState: useAppStore.getState,
    showToast,
    copyText,
    origin: 'palette',
    anchorKey: null,
    viewing: null,
    isOutcomeShown: false,
  };
  const envRef = useRef(env);
  envRef.current = env;

  const getLanguageHints = useCallback(() => {
    const { settled, spoken } = useAppStore.getState().voiceLanguage;
    return { offered: offeredLanguagesOf({ spoken }), settled };
  }, []);

  const getVocabulary = useCallback(() => vocabularyOf({ state: useAppStore.getState() }), []);

  const onPress = useCallback(() => {
    void loadVoiceEngine().catch((error: unknown) =>
      console.warn(`voice engine early load failed, the phrase shows it: ${formatError(error)}`),
    );
    warmSpeechEngine();
    const state = useAppStore.getState();
    ensureVoiceSpare({
      state,
      sessionId: state.currentSessionId,
      workspaceId: state.currentWorkspaceId,
    });
    state.voiceListen({ captureId: null, isFloating: state.appStudio?.kind !== 'voice' });
  }, []);

  const onFault = useCallback(({ error }: FaultParams) => {
    const fault = voiceFaultOf({ kind: error.kind, message: error.message });
    cancelDictation({ getState: useAppStore.getState });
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
    getLanguageHints,
    isEnabled: true,
    onPress,
    onDictate: startDictation,
    onFault,
  });

  useEscapeLayer(abortListening, isListening);

  useShortcut(
    'assistant.open',
    (event) => {
      event.preventDefault();
      toggleAssistant();
    },
    true,
  );

  useEffect(() => {
    void useAppStore.getState().loadVoiceLanguage();
  }, []);

  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  useEffect(() => {
    const state = useAppStore.getState();
    void state.loadVoiceTurns({ workspaceId });
    if (state.voicePlan !== null && planHereOf({ state }) === null) {
      void state.cancelPlan({ planId: state.voicePlan.id });
    }
  }, [workspaceId]);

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
          loadPorts: () =>
            loadVoiceEngine().then((engine) => engine.portsOf({ env: envRef.current })),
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
