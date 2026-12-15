import { useEffect, useRef } from 'react';
import { registerHoldShortcut } from '../../../../shared/keyboard/dispatcher';
import { talkHoldOf, type FaultParams, type TalkHold } from '../../talkHoldOf';
import { voiceTalkPort } from '../../voiceTalkPort';
import type { VoiceLanguage } from '../../voiceTypes';

type Params = {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly getVocabulary: () => ReadonlyArray<string>;
  readonly isEnabled: boolean;
  readonly onPress?: () => void;
  readonly onFault: (params: FaultParams) => void;
};

export const useVoiceTalkKey = ({
  windowLabel,
  language,
  getVocabulary,
  isEnabled,
  onPress,
  onFault,
}: Params): void => {
  const languageRef = useRef(language);
  languageRef.current = language;
  const vocabularyRef = useRef(getVocabulary);
  vocabularyRef.current = getVocabulary;
  const pressRef = useRef(onPress);
  pressRef.current = onPress;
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
      onFault: reportFault,
    });
    const hold: TalkHold = {
      press: () => {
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
