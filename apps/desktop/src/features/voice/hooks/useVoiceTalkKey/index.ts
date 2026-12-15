import { useEffect, useRef } from 'react';
import { registerHoldShortcut } from '../../../../shared/keyboard/dispatcher';
import { talkHoldOf, type FaultParams } from '../../talkHoldOf';
import type { VoiceLanguage } from '../../voiceTypes';

type Params = {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly vocabulary: ReadonlyArray<string>;
  readonly isEnabled: boolean;
  readonly onFault: (params: FaultParams) => void;
};

export const useVoiceTalkKey = ({
  windowLabel,
  language,
  vocabulary,
  isEnabled,
  onFault,
}: Params): void => {
  const languageRef = useRef(language);
  languageRef.current = language;
  const vocabularyRef = useRef(vocabulary);
  vocabularyRef.current = vocabulary;
  const faultRef = useRef(onFault);
  faultRef.current = onFault;

  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    const reportFault = ({ error }: FaultParams): void => faultRef.current({ error });
    const hold = talkHoldOf({
      windowLabel,
      getLanguage: () => languageRef.current,
      getVocabulary: () => vocabularyRef.current,
      onFault: reportFault,
    });
    const unregister = registerHoldShortcut({
      id: 'voice.talk',
      onPress: hold.press,
      onRelease: hold.release,
    });
    return () => {
      hold.abort();
      unregister();
    };
  }, [windowLabel, isEnabled]);
};
