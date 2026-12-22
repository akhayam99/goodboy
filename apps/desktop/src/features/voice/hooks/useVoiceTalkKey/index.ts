import { useEffect, useRef } from 'react';
import { registerHoldShortcut } from '../../../../shared/keyboard/dispatcher';
import { dictationTargetOf } from '../../dictationTargetOf';
import type { DictationTarget } from '../../../../shared/dictation/dictationTypes';
import { talkHoldOf, type FaultParams, type TalkHold } from '../../talkHoldOf';
import { voiceTalkPort } from '../../voiceTalkPort';
import type { VoiceLanguage, VoiceLanguageHints } from '../../voiceTypes';

type Params = {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly getVocabulary: () => ReadonlyArray<string>;
  readonly getLanguageHints: () => VoiceLanguageHints;
  readonly isEnabled: boolean;
  readonly onPress?: () => void;
  readonly onDictate?: (params: DictateParams) => void;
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
  onPress,
  onDictate,
  onFault,
}: Params): void => {
  const languageRef = useRef(language);
  languageRef.current = language;
  const vocabularyRef = useRef(getVocabulary);
  vocabularyRef.current = getVocabulary;
  const hintsRef = useRef(getLanguageHints);
  hintsRef.current = getLanguageHints;
  const pressRef = useRef(onPress);
  pressRef.current = onPress;
  const dictateRef = useRef(onDictate);
  dictateRef.current = onDictate;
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
      onFault: reportFault,
    });
    const hold: TalkHold = {
      press: () => {
        const target = dictationTargetOf({ element: document.activeElement });
        const dictate = dictateRef.current;
        if (target !== null && dictate !== undefined) {
          dictate({ target });
          inner.press();
          return;
        }
        pressRef.current?.();
        inner.press();
      },
      release: inner.release,
      abort: inner.abort,
    };
    voiceTalkPort.hold = hold;
    const unregister = registerHoldShortcut({
      id: 'voice.talk',
      onPress: hold.press,
      onRelease: hold.release,
    });
    return () => {
      hold.abort();
      unregister();
      if (voiceTalkPort.hold === hold) {
        voiceTalkPort.hold = null;
      }
    };
  }, [windowLabel, isEnabled]);
};
