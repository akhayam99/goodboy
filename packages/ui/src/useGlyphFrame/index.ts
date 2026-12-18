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
    const timer = setInterval(() => setFrame((current) => current + 1), DECODE_FRAME_MS);
    return () => clearInterval(timer);
  }, [isActive]);

  return frame;
};
