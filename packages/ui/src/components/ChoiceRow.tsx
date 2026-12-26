import type { KeyboardEventHandler } from 'react';
import { cn } from '../cn';
import { ICON_SIZE } from '../iconSize';
import { X } from '../icons';
import { Kbd } from './Kbd';
import { SelectableRow } from './SelectableRow';

export type ChoiceRowKind = 'mark' | 'pick' | 'act';

export type ChoiceRowProps = {
  readonly kind: ChoiceRowKind;
  readonly index: number | null;
  readonly label: string;
  readonly detail?: string | null;
  readonly hint?: string | null;
  readonly isMarked?: boolean;
  readonly isDisabled?: boolean;
  readonly isShort?: boolean;
  readonly tabIndex?: number;
  readonly onSelect: () => void;
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
};

const MAX_NUMBERED = 9;

const ROLE = {
  mark: 'radio',
  pick: 'option',
  act: undefined,
} as const satisfies Record<ChoiceRowKind, 'radio' | 'option' | undefined>;

const FLUSH_CLASSES =
  'relative isolate min-w-0 items-center gap-tight px-0 text-ui text-foreground before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 before:rounded-md hover:bg-transparent hover:before:bg-hover data-[marked=true]:before:bg-selected';

export const ChoiceRow = ({
  kind,
  index,
  label,
  detail = null,
  hint = null,
  isMarked = false,
  isDisabled = false,
  isShort = false,
  tabIndex,
  onSelect,
  onKeyDown,
}: ChoiceRowProps) => (
  <SelectableRow
    selected={false}
    {...(ROLE[kind] !== undefined && { role: ROLE[kind] })}
    {...(kind === 'mark' && { isChecked: isMarked })}
    {...(kind === 'pick' && { ariaSelected: isMarked })}
    dataAttributes={{ 'data-choice-row': '', 'data-marked': isMarked }}
    isDisabled={isDisabled}
    {...(tabIndex !== undefined && { tabIndex })}
    onClick={onSelect}
    {...(onKeyDown !== undefined && { onKeyDown })}
    className={cn(FLUSH_CLASSES, isShort ? 'h-8' : 'min-h-9 py-2')}
  >
    {index === null ? (
      <span aria-hidden className="flex w-5 shrink-0 justify-center text-muted-foreground">
        <X size={ICON_SIZE.row} />
      </span>
    ) : null}
    {index !== null && index < MAX_NUMBERED ? (
      <Kbd aria-hidden look="cap" isMarked={isMarked}>
        {index + 1}
      </Kbd>
    ) : null}
    <span
      className={cn(
        'min-w-0 flex-1',
        isShort ? 'truncate' : 'wrap-anywhere',
        index === null && 'text-muted-foreground',
      )}
    >
      {label}
    </span>
    {detail === null ? null : (
      <span className="max-w-2/5 shrink-0 truncate text-meta text-muted-foreground">{detail}</span>
    )}
    {hint === null ? null : (
      <span className="shrink-0 text-meta text-faint-foreground">{hint}</span>
    )}
  </SelectableRow>
);
