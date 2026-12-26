import { useState, type ReactNode } from 'react';
import { FoldLine } from '@goodboy/ui';
import { DecisionMark } from '../../../decisions/decisionSurfaces';
import type { TraceFoldRow } from './traceFoldTypes';

type Props = {
  readonly row: TraceFoldRow;
  readonly isOpenAtStart: boolean;
  readonly children: ReactNode;
};

export const TraceFold = ({ row, isOpenAtStart, children }: Props) => {
  const [isOpen, setIsOpen] = useState(isOpenAtStart);
  return (
    <li data-trace-fold={row.key} className="min-w-0">
      <FoldLine
        glyph={row.foldKind === 'done' ? <DecisionMark kind="done" /> : null}
        isOpen={isOpen}
        isBodyFlush
        onSelect={() => setIsOpen((wasOpen) => !wasOpen)}
        body={children}
      >
        <span className="text-faint-foreground">{row.label}</span>
      </FoldLine>
    </li>
  );
};
