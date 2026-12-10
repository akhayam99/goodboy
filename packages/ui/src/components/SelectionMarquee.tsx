import { cn } from '../cn';
import { tintClasses } from '../tint';

export type SelectionMarqueeProps = {
  readonly rect: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  } | null;
};

export const SelectionMarquee = ({ rect }: SelectionMarqueeProps) => {
  if (rect === null) {
    return null;
  }
  return (
    <div
      aria-hidden
      data-selection-marquee
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
      className={cn(
        'pointer-events-none absolute z-10 rounded-sm border opacity-60',
        tintClasses('primary').border,
        tintClasses('primary').bg,
      )}
    />
  );
};
