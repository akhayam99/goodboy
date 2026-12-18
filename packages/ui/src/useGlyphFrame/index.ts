import { useEffect, useState } from 'react';
import { DECODE_FRAME_MS } from '../decodeGlyphs';
import { prefersReducedMotion } from '../prefersReducedMotion';

type Params = {
  readonly isActive: boolean;
};

export const useGlyphFrame = ({ isActive }: Params): number => {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!isActive || prefersReducedMotion()) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = (): void => {
      setFrame((current) => current + 1);
      timer = setTimeout(tick, DECODE_FRAME_MS);
    };
    timer = setTimeout(tick, DECODE_FRAME_MS);
    return () => clearTimeout(timer);
  }, [isActive]);

  return frame;
};
