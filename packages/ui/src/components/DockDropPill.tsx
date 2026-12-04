import { cn } from '../cn';
import { DROP_CHIP_SURFACE } from '../dropChipSurface';
import type { DockAnchor, DockDropZone } from '../dockDropZonesOf';
import { DockDropGlyphSmall } from './DockDropGlyphSmall';

type Props = {
  readonly zone: DockDropZone;
  readonly anchor: DockAnchor;
  readonly isHovered: boolean;
  readonly isHidden: boolean;
};

const SHIFT = {
  start: '',
  center: '-translate-x-1/2',
  end: '-translate-x-full',
} as const;

const ORIGIN = {
  start: 'origin-left',
  center: 'origin-center',
  end: 'origin-right',
} as const;

export const DockDropPill = ({ zone, anchor, isHovered, isHidden }: Props) => (
  <div
    data-dock-zone={zone.id}
    aria-hidden="true"
    data-dock-zone-label={zone.label}
    data-dock-zone-hovered={isHovered ? '' : undefined}
    style={{ left: anchor.x, top: anchor.y }}
    className={cn(
      'absolute -translate-y-1/2 motion-safe:transition-[left,top,opacity] motion-safe:duration-quick motion-safe:ease-enter',
      SHIFT[anchor.align],
      isHidden && 'opacity-0',
    )}
  >
    <div
      className={cn(
        DROP_CHIP_SURFACE,
        'flex h-8 items-center gap-2 whitespace-nowrap rounded-full pl-2 pr-3 text-eyebrow text-foreground motion-safe:animate-drop-in [&>*]:motion-safe:transition-opacity [&>*]:motion-safe:duration-quick motion-safe:transition-[transform,background-color,color] motion-safe:duration-quick motion-safe:ease-enter',
        ORIGIN[anchor.align],
      )}
    >
      <DockDropGlyphSmall placement={zone.placement} />
      <span>{zone.label}</span>
    </div>
  </div>
);
