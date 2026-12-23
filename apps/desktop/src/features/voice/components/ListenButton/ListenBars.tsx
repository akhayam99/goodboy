import { forwardRef } from 'react';
import type { IconGlyphProps } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';

const BOX = 16;
const BAR_WIDTH = 2;
const REST_HEIGHT = 3;
const BARS = [
  { x: 2, reach: 0.55 },
  { x: 5.5, reach: 1 },
  { x: 9, reach: 0.75 },
  { x: 12.5, reach: 0.45 },
] as const;
const FULL_LEVEL = 0.5;

export const ListenBars = forwardRef<SVGSVGElement, IconGlyphProps>(
  ({ size = BOX, alt: _alt, weight: _weight, color: _color, ...rest }, ref) => {
    const level = useAppStore((state) =>
      state.voiceListening?.state === 'listening' ? state.voiceLevel : 0,
    );
    const loudness = Math.min(1, level / FULL_LEVEL);
    return (
      <svg
        ref={ref}
        width={size}
        height={size}
        viewBox={`0 0 ${BOX} ${BOX}`}
        fill="currentColor"
        data-listen-bars=""
        {...rest}
      >
        {BARS.map((bar) => {
          const height = REST_HEIGHT + (BOX - 2 - REST_HEIGHT) * loudness * bar.reach;
          return (
            <rect
              key={bar.x}
              x={bar.x}
              y={(BOX - height) / 2}
              width={BAR_WIDTH}
              height={height}
              rx={BAR_WIDTH / 2}
            />
          );
        })}
      </svg>
    );
  },
);
ListenBars.displayName = 'ListenBars';
