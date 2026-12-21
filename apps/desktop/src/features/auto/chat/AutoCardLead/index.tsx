import { useState } from 'react';
import { Disclosure } from '@goodboy/ui';
import { withoutReasonCodesOf } from '../../withoutReasonCodesOf';
import type { InsertionLeadLine } from '../../../../shared/types/transcriptInsertion';

type Props = {
  readonly lines: ReadonlyArray<InsertionLeadLine>;
};

export const AutoCardLead = ({ lines }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const first = lines[0];
  if (first === undefined) {
    return null;
  }
  return (
    <Disclosure
      testId="card-lead"
      isOpen={isOpen}
      onToggle={() => setIsOpen((was) => !was)}
      triggerClassName="w-full text-meta text-faint-foreground"
      label={
        <>
          <span className="shrink-0">Lead</span>
          {isOpen ? null : (
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {withoutReasonCodesOf({ text: first.text })}
            </span>
          )}
          {lines.length > 1 && !isOpen ? (
            <span className="shrink-0 tabular-nums">{`+${lines.length - 1}`}</span>
          ) : null}
        </>
      }
    >
      <ul className="flex min-w-0 flex-col gap-1 py-1 text-meta text-muted-foreground">
        {lines.map((line) => (
          <li key={line.key} className="min-w-0 whitespace-pre-wrap">
            {withoutReasonCodesOf({ text: line.text })}
          </li>
        ))}
      </ul>
    </Disclosure>
  );
};
