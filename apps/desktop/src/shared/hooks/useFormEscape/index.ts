import { useEscapeLayer } from '@goodboy/ui';
import { focusedElement } from '../../utils/focusedElement';

type Params = {
  readonly isKept: boolean;
  readonly isActive?: boolean;
  readonly onClose: () => void;
};

export const useFormEscape = ({ isKept, isActive = true, onClose }: Params): void => {
  useEscapeLayer(() => {
    if (isKept) {
      focusedElement()?.blur();
      return;
    }
    onClose();
  }, isActive);
};
