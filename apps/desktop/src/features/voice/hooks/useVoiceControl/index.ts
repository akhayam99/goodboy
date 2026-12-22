import { useCallback, useEffect, useRef } from 'react';
import { formatError, useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useCopyText } from '../../../../shared/hooks/useCopyText';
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
import { windowLabelOf } from '../../windowLabelOf';
import { hearListenState } from '../../listening/hearListenState';
import { setListeningAway } from '../../listening/setListeningAway';
import { stopListening } from '../../listening/stopListening';
import { toggleListening } from '../../listening/toggleListening';
import type { VoiceHeard } from '../../../../store/slices/voice/state';
import { useIsPaneOpen } from '../useIsPaneOpen';
import { useVoiceSpare } from '../useVoiceSpare';
import { useVoiceTalkKey } from '../useVoiceTalkKey';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';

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
  void setListeningAway({ isAway: false, getState: useAppStore.getState });
};

const pauseOnBlur = (): void => {
  void setListeningAway({ isAway: true, getState: useAppStore.getState });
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

  const heardBeforeRef = useRef<VoiceHeard | null>(null);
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
    heardBeforeRef.current = state.voiceHeard;
    state.voiceListen({ captureId: null });
  }, []);

  const onTap = useCallback(() => {
    cancelDictation({ getState: useAppStore.getState });
    const state = useAppStore.getState();
    const before = heardBeforeRef.current;
    heardBeforeRef.current = null;
    if (state.voiceHeard?.verdict === 'listening') {
      state.voiceForgetHeard();
      if (before !== null && before.verdict !== 'listening') {
        state.voiceShowHeard({ heard: before });
      }
    }
    toggleListening({ getState: useAppStore.getState });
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
    onTap,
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
    window.addEventListener('blur', pauseOnBlur);
    return () => {
      window.removeEventListener('focus', recheckOnFocus);
      window.removeEventListener('blur', pauseOnBlur);
    };
  }, []);

  const isPaneOpen = useIsPaneOpen();
  useEffect(() => {
    if (!isPaneOpen) {
      stopListening({ getState: useAppStore.getState, note: null });
    }
  }, [isPaneOpen]);

  useEffect(() => {
    let stop: (() => void) | null = null;
    let isGone = false;
    void listenVoiceEvents({
      onListen: ({ listen }) => hearListenState({ listen, getState: useAppStore.getState }),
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
