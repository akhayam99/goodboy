import type { KeyboardEvent } from 'react';
import type { WeightClass } from '@goodboy/types';
import { cn, OverflowMenu, Switch, type MenuEntry } from '@goodboy/ui';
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

type EntriesParams = Pick<Props, 'row' | 'onMove' | 'onReset'>;

const menuEntriesOf = ({ row, onMove, onReset }: EntriesParams): ReadonlyArray<MenuEntry> => {
  const moves = WEIGHT_ORDER.filter((weight) => weight !== row.weight).map((weight): MenuEntry => ({
    kind: 'item',
    key: weight,
    label: `Move to ${WEIGHT_COPY[weight].label}`,
    onSelect: () => onMove(weight),
  }));
  if (!row.isMoved) {
    return moves;
  }
  return [
    ...moves,
    { kind: 'item', key: 'reset', label: 'Back to shipped weight', onSelect: onReset },
  ];
};

export const WeightModelRow = ({ row, isDisabled, onMove, onReset, onSwitch }: Props) => {
  const label = `${row.name} ${row.version}`;
  const onKey = ({ event }: KeyParams) => {
    if (!event.altKey || isDisabled || event.target !== event.currentTarget) {
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    const target =
      WEIGHT_ORDER[WEIGHT_ORDER.indexOf(row.weight) + (event.key === 'ArrowLeft' ? -1 : 1)];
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
      <OverflowMenu
        label={`Move ${label}`}
        entries={menuEntriesOf({ row, onMove, onReset })}
        disabled={isDisabled}
      />
      <Switch
        ariaLabel={`Use ${label}`}
        checked={row.isOn}
        disabled={isDisabled}
        onChange={onSwitch}
      />
    </li>
  );
};
