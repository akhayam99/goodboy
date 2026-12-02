import { useEffect } from 'react';
import { isTauriRuntime } from '../../../../../shared/lib/isTauriRuntime';
import { isMainWindow } from '../../../../workspace/window';
import { callChipCommands } from '../../callChipCommands';
import { reportChipError } from '../../reportChipError';

type Params = {
  readonly isShown: boolean;
};

export const useHeaderPresence = ({ isShown }: Params): void => {
  useEffect(() => {
    if (!isTauriRuntime() || !isMainWindow()) {
      return;
    }
    callChipCommands
      .header({ isShown })
      .catch((error: unknown) =>
        reportChipError({ title: "Couldn't tell the call chip whether the header shows", error }),
      );
  }, [isShown]);
};
