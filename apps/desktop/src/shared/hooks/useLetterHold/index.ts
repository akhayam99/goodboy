import { useEffect } from 'react';
import { listenToLeftKeys } from '../../keyboard/dispatcher';
import { isTextEntryTarget } from '../../keyboard/isTypingTarget';
import { letterHold } from '../../keyboard/letterHold';
import { SHORTCUTS } from '../../keyboard/registry';
import { focusedElement } from '../../utils/focusedElement';

const ENDS_A_SENTENCE: ReadonlySet<string> = new Set([
  SHORTCUTS['overlay.close'].combo,
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const holdLetters = (): void => {
  letterHold.isOn = true;
};

export const useLetterHold = (): (() => void) => {
  useEffect(() => {
    const stopListening = listenToLeftKeys({
      listener: {
        onPress: ({ key }) => {
          if (key === null || ENDS_A_SENTENCE.has(key) || isTextEntryTarget(focusedElement())) {
            letterHold.isOn = false;
          }
        },
        onLeftKey: () => undefined,
      },
    });
    return () => {
      stopListening();
      letterHold.isOn = false;
    };
  }, []);

  return holdLetters;
};
