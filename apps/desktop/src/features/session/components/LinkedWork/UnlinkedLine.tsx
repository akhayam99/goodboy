import { useEffect, useRef } from 'react';
import { Undo2 } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly identifier: string;
  readonly isBusy: boolean;
  readonly onUndo: () => void;
};

export const UnlinkedLine = ({ identifier, isBusy, onUndo }: Props) => {
  const undoRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    undoRef.current?.focus();
  }, []);
  return (
    <div
      data-unlinked-task={identifier}
      className="flex h-9 min-w-0 items-center justify-between gap-tight px-3 text-body text-muted-foreground"
    >
      <span role="status" className="min-w-0 truncate">{`Unlinked ${identifier}`}</span>
      <Button
        ref={undoRef}
        variant="ghost"
        size="sm"
        isBusy={isBusy}
        aria-label={`Undo unlink of ${identifier}`}
        onClick={onUndo}
      >
        <Undo2 size={ICON_SIZE.row} aria-hidden />
        Undo
      </Button>
    </div>
  );
};
