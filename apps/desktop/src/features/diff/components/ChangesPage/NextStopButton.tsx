import { Button, ICON_SIZE, ICON_WEIGHT, Tooltip } from '@goodboy/ui';
import { ArrowDown, Check } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import type { NextStopState } from '../../hooks/useNextStop';

type Props = {
  readonly stop: NextStopState;
  readonly isReadOnly: boolean;
};

const KEYS = shortcutGlyphs('diff.nextUnviewed');

export const NextStopButton = ({ stop, isReadOnly }: Props) => {
  if (stop.isDone && !isReadOnly) {
    return (
      <span
        role="status"
        className="flex shrink-0 items-center gap-tight px-1 text-meta text-muted-foreground"
      >
        <Check
          size={ICON_SIZE.mark}
          weight={ICON_WEIGHT.check}
          aria-hidden
          className="text-success"
        />
        All viewed
      </span>
    );
  }
  const hint = isReadOnly
    ? 'Goes to the next file'
    : stop.left === null
      ? 'Marks this file viewed and goes on'
      : `Marks this file viewed and goes on, ${stop.left} left`;
  return (
    <Tooltip content={`${hint}  ${KEYS}`}>
      <Button size="sm" variant="secondary" data-diff-next="" onClick={stop.next}>
        Next
        <ArrowDown size={ICON_SIZE.control} aria-hidden />
      </Button>
    </Tooltip>
  );
};
