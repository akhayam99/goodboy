import { useRef, type KeyboardEvent } from 'react';
import { PickRow } from './PickRow';
import type { PickRowItem } from './pickRowItem';
import { RadioMark } from './RadioMark';

type MarkParams = {
  readonly id: string;
};

type Props = {
  readonly label: string;
  readonly items: ReadonlyArray<PickRowItem>;
  readonly markedId: string | null;
  readonly isDisabled?: boolean;
  readonly onMark: (params: MarkParams) => void;
  readonly onEnter?: (params: MarkParams) => void;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
  readonly index: number;
};

const STEP_OF_KEY: Readonly<Record<string, number>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

export const PickRows = ({
  label,
  items,
  markedId,
  isDisabled = false,
  onMark,
  onEnter,
}: Props) => {
  const groupRef = useRef<HTMLDivElement>(null);
  const markedIndex = Math.max(
    0,
    items.findIndex((item) => item.id === markedId),
  );

  const onKeyDown = ({ event, index }: KeyParams): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const item = items[index];
    if (event.key === 'Enter' && onEnter !== undefined && item !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      onEnter({ id: item.id });
      return;
    }
    const step = STEP_OF_KEY[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    const target = (index + step + items.length) % items.length;
    const next = items[target];
    if (next === undefined) {
      return;
    }
    onMark({ id: next.id });
    groupRef.current?.querySelectorAll<HTMLElement>('[data-pick-row]')[target]?.focus();
  };

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      className="flex min-w-0 flex-col gap-0.5"
    >
      {items.map((item, index) => (
        <PickRow
          key={item.id}
          icon={<RadioMark isMarked={item.id === markedId} />}
          title={item.title}
          detail={item.detail}
          end={item.end}
          isMarked={item.id === markedId}
          isDisabled={isDisabled}
          tabIndex={index === markedIndex ? 0 : -1}
          onPick={() => onMark({ id: item.id })}
          onKeyDown={(event) => onKeyDown({ event, index })}
        />
      ))}
    </div>
  );
};
