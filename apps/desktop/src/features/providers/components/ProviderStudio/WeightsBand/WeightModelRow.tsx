import type { KeyboardEvent } from 'react';
import type { WeightClass } from '@goodboy/types/weights';
import { ChevronLeft, ChevronRight, RotateCcw } from '@goodboy/ui/icons';
import { cn, IconButton, Switch } from '@goodboy/ui';
import { WEIGHT_COPY } from './weightCopy';
import { WEIGHT_ORDER } from './weightOrder';
import type { WeightRow } from './weightColumnsOf';

type Props = {
  readonly row: WeightRow;
  readonly isDisabled: boolean;
  readonly onMove: (weight: WeightClass) => void;
  readonly onReset: () => void;
  readonly onSwitch: (isOn: boolean) => void;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLLIElement>;
};

export const WeightModelRow = ({ row, isDisabled, onMove, onReset, onSwitch }: Props) => {
  const label = `${row.name} ${row.version}`;
  const at = WEIGHT_ORDER.indexOf(row.weight);
  const heavier = WEIGHT_ORDER[at - 1];
  const lighter = WEIGHT_ORDER[at + 1];
  const onKey = ({ event }: KeyParams) => {
    if (!event.altKey || isDisabled || event.target !== event.currentTarget) {
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    const target = event.key === 'ArrowLeft' ? heavier : lighter;
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    onMove(target);
  };

  return (
    <li
      tabIndex={0}
      data-weight-row={`${row.provider}:${row.key}`}
      aria-label={`${label}, ${WEIGHT_COPY[row.weight].label}. Alt plus arrow left or right moves it.`}
      onKeyDown={(event) => onKey({ event })}
      className="flex min-w-0 items-center gap-tight rounded-md px-1"
    >
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-meta',
          row.isOn ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        {row.name}
        <span className="text-faint-foreground"> {row.version}</span>
        {row.isThinker ? <span className="text-faint-foreground"> thinks</span> : null}
      </span>
      {heavier === undefined ? null : (
        <IconButton
          icon={ChevronLeft}
          size="xs"
          variant="ghost"
          label={`Move ${label} to ${WEIGHT_COPY[heavier].label}`}
          disabled={isDisabled}
          onClick={() => onMove(heavier)}
        />
      )}
      {lighter === undefined ? null : (
        <IconButton
          icon={ChevronRight}
          size="xs"
          variant="ghost"
          label={`Move ${label} to ${WEIGHT_COPY[lighter].label}`}
          disabled={isDisabled}
          onClick={() => onMove(lighter)}
        />
      )}
      {row.isMoved ? (
        <IconButton
          icon={RotateCcw}
          size="xs"
          variant="ghost"
          label={`Put ${label} back to its shipped weight`}
          disabled={isDisabled}
          onClick={onReset}
        />
      ) : null}
      <Switch
        ariaLabel={`Use ${label}`}
        checked={row.isOn}
        disabled={isDisabled}
        onChange={onSwitch}
      />
    </li>
  );
};
