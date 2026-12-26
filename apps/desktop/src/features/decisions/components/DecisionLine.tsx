import { useState, type ReactNode } from 'react';
import { Button, FoldLine } from '@goodboy/ui';
import { DecisionMark, type DecisionMarkKind } from './DecisionMark';

type Props = {
  readonly id: string;
  readonly kind: DecisionMarkKind;
  readonly text: string;
  readonly answer?: string | null;
  readonly note?: string | null;
  readonly look?: 'page' | 'row';
  readonly actions?: ReactNode;
  readonly onUndo?: () => void;
  readonly body?: ReactNode;
};

export const DecisionLine = ({
  id,
  kind,
  text,
  answer = null,
  note = null,
  look = 'page',
  actions = null,
  onUndo,
  body = null,
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <FoldLine
      look={look}
      glyph={<DecisionMark kind={kind} />}
      dataAttributes={{ 'data-decision-line': id, 'data-decision-state': kind }}
      actions={
        onUndo === undefined ? (
          actions
        ) : (
          <>
            {actions}
            <Button variant="quiet" size="xs" onClick={onUndo}>
              Undo
            </Button>
          </>
        )
      }
      {...(body !== null && { isOpen, onSelect: () => setIsOpen((wasOpen) => !wasOpen), body })}
    >
      <span className={answer === null ? 'text-foreground' : undefined}>{text}</span>
      {answer === null ? null : <span className="text-foreground">{` ${answer}`}</span>}
      {note === null ? null : <span className="text-faint-foreground">{` ${note}`}</span>}
    </FoldLine>
  );
};
