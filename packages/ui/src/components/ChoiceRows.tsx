import { useRef, type KeyboardEvent } from 'react';
import { ChoiceRow } from './ChoiceRow';
import { nextEnabledIndex } from './tabListKeys';

export type ChoiceRowOption = {
  readonly value: string;
  readonly label: string;
  readonly detail?: string | null;
  readonly isRecommended?: boolean;
};

type ChangeParams = {
  readonly value: string;
};

export type ChoiceRowsProps = {
  readonly ariaLabel: string;
  readonly options: ReadonlyArray<ChoiceRowOption>;
  readonly value: string | null;
  readonly isDisabled?: boolean;
  readonly onChange: (params: ChangeParams) => void;
};

type MoveParams = {
  readonly key: string;
  readonly index: number;
  readonly count: number;
};

const moveTargetOf = ({ key, index, count }: MoveParams): number | null => {
  const options = Array.from({ length: count }, () => ({ disabled: false }));
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return nextEnabledIndex({ options, startIndex: index, direction: 1 });
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return nextEnabledIndex({ options, startIndex: index, direction: -1 });
  }
  if (key === 'Home') {
    return 0;
  }
  return key === 'End' ? count - 1 : null;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
  readonly index: number;
};

export const ChoiceRows = ({
  ariaLabel,
  options,
  value,
  isDisabled = false,
  onChange,
}: ChoiceRowsProps) => {
  const groupRef = useRef<HTMLDivElement>(null);
  const markedIndex = options.findIndex((option) => option.value === value);
  const move = ({ event, index }: KeyParams): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = moveTargetOf({ key: event.key, index, count: options.length });
    const option = target === null ? undefined : options[target];
    if (target === null || option === undefined) {
      return;
    }
    event.preventDefault();
    onChange({ value: option.value });
    groupRef.current?.querySelectorAll<HTMLElement>('[data-choice-row]')[target]?.focus();
  };
  return (
    <div ref={groupRef} role="radiogroup" aria-label={ariaLabel} className="flex min-w-0 flex-col">
      {options.map((option, index) => (
        <ChoiceRow
          key={option.value}
          index={index}
          kind="mark"
          label={option.label}
          detail={option.detail ?? null}
          hint={option.isRecommended === true ? 'Recommended' : null}
          isMarked={index === markedIndex}
          isDisabled={isDisabled}
          tabIndex={index === Math.max(0, markedIndex) ? 0 : -1}
          onSelect={() => onChange({ value: option.value })}
          onKeyDown={(event) => move({ event, index })}
        />
      ))}
    </div>
  );
};
