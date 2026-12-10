import { findClaims } from '../../keyboard/findClaims';
import { isTerminalFocused } from '../../keyboard/isTerminalFocused';
import { useShortcut } from '../../keyboard/useShortcut';

type Params = {
  readonly onUnclaimed: () => void;
};

export const useFindShortcut = ({ onUnclaimed }: Params): void => {
  useShortcut('find.view', () => {
    if (findClaims.openFocused() || isTerminalFocused() || findClaims.openTopmost()) {
      return;
    }
    onUnclaimed();
  });
};
