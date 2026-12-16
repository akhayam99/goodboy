import { useRef } from 'react';
import { Kbd, SelectableRow } from '@goodboy/ui';
import type { PendingClarify } from '../../../commands/plan';
import { useFocusReturn } from '../../hooks/useFocusReturn';

type Props = {
  readonly clarify: PendingClarify;
  readonly isSpoken: boolean;
  readonly shouldTakeFocus: boolean;
  readonly onPick: (index: number) => void;
};

type HintParams = {
  readonly count: number;
  readonly isSpoken: boolean;
};

const hintOf = ({ count, isSpoken }: HintParams): string => {
  const keys = count === 2 ? 'press 1 or 2' : `press 1 to ${count}`;
  return isSpoken ? `Say the number or ${keys}` : `${keys.charAt(0).toUpperCase()}${keys.slice(1)}`;
};

export const ClarifyBlock = ({ clarify, isSpoken, shouldTakeFocus, onPick }: Props) => {
  const listRef = useRef<HTMLDivElement>(null);
  useFocusReturn({
    target: () =>
      shouldTakeFocus
        ? (listRef.current?.querySelector<HTMLElement>('[role="option"]') ?? null)
        : null,
  });

  return (
    <div data-voice-clarify="" className="flex min-w-0 flex-col gap-tight">
      <p className="text-ui text-foreground">{clarify.question}</p>
      <div
        ref={listRef}
        role="listbox"
        aria-label={clarify.question}
        className="flex min-w-0 flex-col"
      >
        {clarify.candidates.map((candidate, index) => (
          <SelectableRow
            key={`${candidate.label}-${index}`}
            selected={false}
            role="option"
            ariaSelected={false}
            onClick={() => onPick(index)}
            className="h-10 min-w-0 items-center gap-tight px-2"
          >
            <Kbd look="cap">{index + 1}</Kbd>
            <span className="min-w-0 flex-1 truncate text-ui text-foreground">
              {candidate.label}
            </span>
            {candidate.detail === null ? null : (
              <span className="shrink-0 text-meta text-muted-foreground">{candidate.detail}</span>
            )}
          </SelectableRow>
        ))}
      </div>
      {(clarify.more ?? 0) > 0 ? (
        <p className="text-meta text-muted-foreground">{`${clarify.more} more in Search or run`}</p>
      ) : null}
      <p className="text-meta text-faint-foreground">
        {hintOf({ count: clarify.candidates.length, isSpoken })}
      </p>
    </div>
  );
};
