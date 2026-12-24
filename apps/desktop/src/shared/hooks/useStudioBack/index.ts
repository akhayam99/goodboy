import { useLayoutEffect, useMemo, useRef } from 'react';
import type { PageBack } from '@goodboy/ui';
import { useStudioFrame } from '../../components/StudioShell/studioFrameContext';
import { studioUpSlot } from '../../components/StudioShell/studioUpSlot';

type Params = {
  readonly word: string;
  readonly onBack: () => void;
};

export const useStudioBack = ({ word, onBack }: Params): PageBack => {
  const isInStudio = useStudioFrame() !== null;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  useLayoutEffect(() => {
    if (!isInStudio) {
      return;
    }
    return studioUpSlot.claim({ up: () => onBackRef.current });
  }, [isInStudio]);
  return useMemo(() => ({ word, onBack: () => onBackRef.current() }), [word]);
};
