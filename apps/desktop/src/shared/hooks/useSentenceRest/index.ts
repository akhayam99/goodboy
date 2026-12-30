import { useEffect } from 'react';
import { listenToLeftKeys } from '../../keyboard/dispatcher';
import { hasWordsIn } from '../../keyboard/hasWordsIn';
import { SHORTCUTS } from '../../keyboard/registry';
import { focusedElement } from '../../utils/focusedElement';
import { useLetterHold } from '../useLetterHold';

const PAGE = '[data-studio-detail]';

export const useSentenceRest = (): void => {
  const holdLetters = useLetterHold();

  useEffect(
    () =>
      listenToLeftKeys({
        listener: {
          onPress: ({ key }) => {
            if (key !== SHORTCUTS['overlay.close'].combo) {
              return;
            }
            const field = focusedElement();
            const isOnPage = field !== null && field.closest(PAGE) !== null;
            if (isOnPage && hasWordsIn({ target: field })) {
              holdLetters();
            }
          },
          onLeftKey: () => undefined,
        },
      }),
    [holdLetters],
  );
};
