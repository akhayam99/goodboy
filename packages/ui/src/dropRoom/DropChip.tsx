import { cn } from '../cn';
import { DROP_CHIP_SURFACE } from '../dropChipSurface';

type Props = {
  readonly x: number;
  readonly y: number;
  readonly title: string;
  readonly sentence: string | null;
};

const OFFSET_X_PX = 12;
const OFFSET_Y_PX = 16;
const FLIP_ROOM_PX = 240;
const CHIP_HEIGHT_PX = 52;

export const DropChip = ({ x, y, title, sentence }: Props) => {
  const isRaised = y + OFFSET_Y_PX + CHIP_HEIGHT_PX > document.documentElement.clientHeight;
  const isFlipped = x > document.documentElement.clientWidth - FLIP_ROOM_PX;
  return (
    <div
      data-drop-chip=""
      style={{
        left: isFlipped ? x - OFFSET_X_PX : x + OFFSET_X_PX,
        top: isRaised ? y - OFFSET_Y_PX : y + OFFSET_Y_PX,
      }}
      className={cn(
        DROP_CHIP_SURFACE,
        'absolute flex w-max max-w-72 flex-col rounded-lg px-3 py-1',
        isFlipped && '-translate-x-full',
        isRaised && '-translate-y-full',
      )}
    >
      <span className="max-w-full truncate text-ui text-strong text-foreground">{title}</span>
      {sentence === null ? null : (
        <span className="max-w-full truncate text-meta text-muted-foreground">{sentence}</span>
      )}
    </div>
  );
};
