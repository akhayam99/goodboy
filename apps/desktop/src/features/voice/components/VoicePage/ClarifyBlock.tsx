import { useEffect, useRef } from 'react';
import { Kbd } from '@goodboy/ui';
import type { PendingClarify } from '../../../commands/plan';

type Props = {
  readonly clarify: PendingClarify;
  readonly onPick: (index: number) => void;
};

export const ClarifyBlock = ({ clarify, onPick }: Props) => {
  const listRef = useRef<HTMLUListElement>(null);
  const count = clarify.candidates.length;

  useEffect(() => {
    listRef.current?.focus();
  }, []);

  const hint =
    count === 2 ? 'Say the number or press 1 or 2' : `Say the number or press 1 to ${count}`;

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <p className="text-ui text-foreground">{clarify.question}</p>
      <ul
        ref={listRef}
        role="listbox"
        tabIndex={0}
        aria-label={clarify.question}
        onKeyDown={(event) => {
          const picked = Number.parseInt(event.key, 10);
          if (Number.isNaN(picked) || picked < 1 || picked > count) {
            return;
          }
          event.preventDefault();
          onPick(picked - 1);
        }}
        className="flex min-w-0 flex-col rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        {clarify.candidates.map((candidate, index) => (
          <li
            key={`${candidate.label}-${index}`}
            role="option"
            aria-selected={false}
            onClick={() => onPick(index)}
            className="flex h-10 min-w-0 cursor-pointer items-center gap-tight rounded-md px-2 hover:bg-hover"
          >
            <Kbd look="cap">{index + 1}</Kbd>
            <span className="truncate text-ui text-foreground">{candidate.label}</span>
            {candidate.detail === null ? null : (
              <span className="truncate text-meta text-muted-foreground">{candidate.detail}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="text-meta text-faint-foreground">{hint}</p>
    </div>
  );
};
