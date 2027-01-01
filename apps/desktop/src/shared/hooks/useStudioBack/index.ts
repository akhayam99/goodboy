import { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import type { PageBack } from '@goodboy/ui';
import { useStudioFrame } from '../../components/StudioShell/studioFrameContext';
import { CellShortcutContext } from '../../keyboard/CellShortcutContext';
import { studioUpSlot } from '../../components/StudioShell/studioUpSlot';

type Params = {
  readonly word: string;
  readonly onBack: () => void;
};

export const useStudioBack = ({ word, onBack }: Params): PageBack => {
  const isInStudio = useStudioFrame() !== null;
  const isCellFocused = useContext(CellShortcutContext);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  useLayoutEffect(() => {
    if (!isInStudio || !isCellFocused) {
      return;
    }
    return studioUpSlot.claim({ up: () => onBackRef.current });
  }, [isInStudio, isCellFocused]);
  return useMemo(() => ({ word, onBack: () => onBackRef.current() }), [word]);
};
