import { useEffect, useRef } from 'react';
import { isOffered } from '../../../../shared/platform/isOffered';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import { registerHoldShortcut } from '../../../../shared/keyboard/dispatcher';
import { toCommandError } from '../../../../shared/lib/invokeCommand';
import { dictationHoldPort } from '../../../../shared/dictation/dictationHoldPort';
import { dictationTargetOf } from '../../dictationTargetOf';
import { keepDictation } from '../../keepDictation';
import type { DictationTarget } from '../../../../shared/dictation/dictationTypes';
import { fnGestureOf } from '../../fnGestureOf';
import { listenFnHold } from '../../listenFnHold';
import { talkHoldOf, type FaultParams } from '../../talkHoldOf';
import { tapOrHoldOf } from '../../tapOrHoldOf';
import { voiceTalkPort, type TalkKeyHold } from '../../voiceTalkPort';
import type { VoiceLanguage, VoiceLanguageHints } from '../../voiceTypes';

type Params = {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly getVocabulary: () => ReadonlyArray<string>;
  readonly getLanguageHints: () => VoiceLanguageHints;
  readonly isEnabled: boolean;
  readonly onArm?: () => void;
  readonly onPress?: () => void;
  readonly onNearEnd?: () => void;
  readonly onRelease?: () => void;
  readonly onDictate?: (params: DictateParams) => void;
  readonly onTapStart?: () => void;
  readonly onTap?: () => void;
  readonly onCancel?: () => void;
  readonly onFault: (params: FaultParams) => void;
};

type DictateParams = {
  readonly target: DictationTarget;
};

export const useVoiceTalkKey = ({
  windowLabel,
  language,
  getVocabulary,
  getLanguageHints,
  isEnabled,
  onArm,
  onPress,
  onNearEnd,
  onRelease,
  onDictate,
  onTapStart,
  onTap,
  onCancel,
  onFault,
}: Params): void => {
  const languageRef = useRef(language);
  languageRef.current = language;
  const vocabularyRef = useRef(getVocabulary);
  vocabularyRef.current = getVocabulary;
  const hintsRef = useRef(getLanguageHints);
  hintsRef.current = getLanguageHints;
  const armRef = useRef(onArm);
  armRef.current = onArm;
  const pressRef = useRef(onPress);
  pressRef.current = onPress;
  const nearEndRef = useRef(onNearEnd);
  nearEndRef.current = onNearEnd;
  const releaseRef = useRef(onRelease);
  releaseRef.current = onRelease;
  const dictateRef = useRef(onDictate);
  dictateRef.current = onDictate;
  const tapStartRef = useRef(onTapStart);
  tapStartRef.current = onTapStart;
  const tapRef = useRef(onTap);
  tapRef.current = onTap;
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  const faultRef = useRef(onFault);
  faultRef.current = onFault;

  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    const reportFault = ({ error }: FaultParams): void => faultRef.current({ error });
    const inner = talkHoldOf({
      windowLabel,
      getLanguage: () => languageRef.current,
      getVocabulary: () => vocabularyRef.current(),
      getLanguageHints: () => hintsRef.current(),
      getAwaited: () => dictationHoldPort.awaited.flatMap(({ captureId }) => captureId ?? []),
      onKept: keepDictation,
      onFault: reportFault,
    });
    const begin = (): void => {
      const target = dictationTargetOf({ element: document.activeElement });
      const dictate = dictateRef.current;
      if (target !== null && dictate !== undefined) {
        dictate({ target });
        inner.press();
        return;
      }
      pressRef.current?.();
      inner.press();
    };
    const shared = {
      now: () => performance.now(),
      onArm: () => {
        armRef.current?.();
        inner.arm();
      },
      onPress: begin,
      onNearEnd: () => nearEndRef.current?.(),
      onHoldRelease: () => {
        inner.release();
        releaseRef.current?.();
      },
      onDrop: inner.abort,
      onCancel: () => {
        inner.abort();
        cancelRef.current?.();
      },
    };
    const gesture = tapOrHoldOf({
      ...shared,
      onTap: () => {
        tapStartRef.current?.();
        inner.abort();
        void inner.whenIdle().then(() => tapRef.current?.());
      },
    });
    const fn = fnGestureOf(shared);
    const hold: TalkKeyHold = {
      press: gesture.press,
      release: () => gesture.release({ isKeyUp: false }),
      abort: () => {
        gesture.reset();
        fn.reset();
        inner.abort();
      },
    };
    voiceTalkPort.hold = hold;
    const unregister = registerHoldShortcut({
      id: 'voice.talk',
      onPress: hold.press,
      onRelease: gesture.release,
    });
    const cancelFn = (): void => fn.cancel();
    let isCurrent = true;
    let stopFn: () => void = () => undefined;
    if (isOffered({ thing: 'fnKey' }) && isTauriRuntime()) {
      window.addEventListener('blur', cancelFn);
      void listenFnHold({ onPhase: fn.phase }).then(
        (off) => {
          if (!isCurrent) {
            off();
            return;
          }
          stopFn = off;
        },
        (error: unknown) => reportFault({ error: toCommandError(error) }),
      );
    }
    return () => {
      isCurrent = false;
      stopFn();
      window.removeEventListener('blur', cancelFn);
      hold.abort();
      unregister();
      if (voiceTalkPort.hold === hold) {
        voiceTalkPort.hold = null;
      }
    };
  }, [windowLabel, isEnabled]);
};
