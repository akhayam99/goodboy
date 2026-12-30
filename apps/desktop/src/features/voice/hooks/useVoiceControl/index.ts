import { useCallback, useEffect, useRef } from 'react';
import { formatError, useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useCopyText } from '../../../../shared/hooks/useCopyText';
import type { ActionEnv } from '../../../actions/types';
import { beginDictation } from '../../beginDictation';
import { cancelDictation } from '../../../../shared/dictation/cancelDictation';
import type { DictationTarget } from '../../../../shared/dictation/dictationTypes';
import { hearTranscript } from '../../hearTranscript';
import { listenVoiceEvents } from '../../listenVoiceEvents';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { recheckMicPermission } from '../../recheckMicPermission';
import { stopReply } from '../../reply/stopReply';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { planHereOf } from '../../planHereOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { toggleAssistant } from '../../toggleAssistant';
import type { FaultParams } from '../../talkHoldOf';
import { warmCommandWords } from '../../warmCommandWords';
import { warmSpeechEngine } from '../../warmSpeechEngine';
import { languageHintsOf } from '../../languageHintsOf';
import { vocabularyOf } from '../../vocabularyOf';
import { voiceFaultOf } from '../../voiceFaultOf';
import { voiceTalkPort } from '../../voiceTalkPort';
import { windowLabelOf } from '../../windowLabelOf';
import { windowVoiceRelease } from '../../windowVoiceRelease';
import { clearHoldNote } from '../../listening/clearHoldNote';
import { LISTEN_NOTES } from '../../listening/listenNotes';
import { hearListenState } from '../../listening/hearListenState';
import { setListeningAway } from '../../listening/setListeningAway';
import { stopListening } from '../../listening/stopListening';
import { startListening } from '../../listening/startListening';
import { watchWindowInFront } from '../../listening/watchWindowInFront';
import type { VoiceHeard } from '../../../../store/slices/voice/state';
import { loadOpenReads } from '../../privateReads/loadOpenReads';
import { useIsPaneOpen } from '../useIsPaneOpen';
import { useListeningWait } from '../useListeningWait';
import { useVoiceSpare } from '../useVoiceSpare';
import { useVoiceTalkKey } from '../useVoiceTalkKey';
import { ensureVoiceSpare } from '../../../../store/slices/voice/warm/ensureVoiceSpare';
import { isOffered } from '../../../../shared/platform/isOffered';

const forgetHoldNote = (): void => clearHoldNote({ getState: useAppStore.getState });

const sayHoldEnds = (): void =>
  useAppStore.getState().voiceListenTell({ note: { text: LISTEN_NOTES.holdEnds, isFault: false } });

type DroppedParams = {
  readonly isDictating: boolean;
};

const sayIfPhraseDropped = ({ isDictating }: DroppedParams): void => {
  const state = useAppStore.getState();
  const isDictationDropped = state.voiceDictation !== null && !isDictating;
  const isDropped = state.voiceHeard?.verdict === 'listening' || isDictationDropped;
  state.voiceListenTell({
    note: isDropped ? { text: LISTEN_NOTES.dropped, isFault: false } : null,
  });
};

const abortListening = (): void => {
  cancelDictation({ getState: useAppStore.getState, isByPerson: true });
  voiceTalkPort.hold?.abort();
  forgetHoldNote();
  useAppStore.getState().voiceForgetHeard();
};

type DictateParams = {
  readonly target: DictationTarget;
};

const silenceReply = (): void => stopReply({ getState: useAppStore.getState });

const startDictation = ({ target }: DictateParams): void => {
  sayIfPhraseDropped({ isDictating: true });
  beginDictation({ target, getState: useAppStore.getState });
};

const recheckOnFocus = (): void => {
  void recheckMicPermission({ getState: useAppStore.getState });
  const state = useAppStore.getState();
  void loadOpenReads({ loadSetting: state.loadSetting });
  const workspaceId = voiceWorkspaceOf({ state });
  if (workspaceId === null) {
    return;
  }
  void state.loadVoiceTurns({ workspaceId });
  void state.loadVoiceThread({ workspaceId, isFresh: true });
};

export const useVoiceControl = (): void => {
  const language = useAppStore((state) => state.voiceLanguage.choice);
  const isListening = useAppStore((state) => state.voiceMic === 'listening');
  useVoiceSpare();
  useListeningWait();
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

  const getLanguageHints = useCallback(
    () => languageHintsOf({ state: useAppStore.getState() }),
    [],
  );

  const getVocabulary = useCallback(() => vocabularyOf({ state: useAppStore.getState() }), []);

  const heardBeforeRef = useRef<VoiceHeard | null>(null);
  const pressedAtRef = useRef(0);
  const onArm = useCallback(() => {
    pressedAtRef.current = Date.now();
    silenceReply();
  }, []);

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
    sayIfPhraseDropped({ isDictating: false });
    cancelDictation({ getState: useAppStore.getState });
    state.voiceListen({ captureId: null, startedAtMs: pressedAtRef.current });
  }, []);

  const wasListeningRef = useRef(false);
  const onTapStart = useCallback(() => {
    wasListeningRef.current = useAppStore.getState().voiceListening !== null;
    stopListening({ getState: useAppStore.getState, note: null });
  }, []);

  const dropPhrase = useCallback(() => {
    cancelDictation({ getState: useAppStore.getState });
    forgetHoldNote();
    const state = useAppStore.getState();
    const before = heardBeforeRef.current;
    heardBeforeRef.current = null;
    if (state.voiceHeard?.verdict !== 'listening') {
      return;
    }
    state.voiceForgetHeard();
    if (before !== null && before.verdict !== 'listening') {
      state.voiceShowHeard({ heard: before });
    }
  }, []);

  const onTap = useCallback(() => {
    if (!wasListeningRef.current) {
      void startListening({ getState: useAppStore.getState });
    }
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
    isEnabled: isOffered({ thing: 'talking' }),
    onArm,
    onPress,
    onNearEnd: sayHoldEnds,
    onRelease: forgetHoldNote,
    onDictate: startDictation,
    onTapStart,
    onTap,
    onCancel: dropPhrase,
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
    const state = useAppStore.getState();
    if (state.voiceListening === null && state.voiceMic !== 'listening') {
      windowVoiceRelease.begin({ windowLabel: windowLabelOf() });
    }
    void state.loadVoiceLanguage();
    void warmCommandWords();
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

  useEffect(
    () =>
      watchWindowInFront({
        onChange: ({ isInFront }) =>
          void setListeningAway({ isAway: !isInFront, getState: useAppStore.getState }),
      }),
    [],
  );

  const isPaneOpen = useIsPaneOpen();
  useEffect(() => {
    if (!isPaneOpen) {
      stopReply({ getState: useAppStore.getState });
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
