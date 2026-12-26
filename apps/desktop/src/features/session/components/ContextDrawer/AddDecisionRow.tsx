import { useState } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, Input } from '@goodboy/ui';

type Props = {
  readonly isLocked: boolean;
  readonly onAdd: (text: string) => void;
};

export const AddDecisionRow = ({ isLocked, onAdd }: Props) => {
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null) {
    return (
      <Button
        variant="quiet"
        size="sm"
        disabled={isLocked}
        {...(isLocked && { title: 'Editing opens when the update finishes.' })}
        onClick={() => setDraft('')}
        className="self-start px-0 font-normal hover:bg-transparent"
      >
        <Plus size={ICON_SIZE.row} aria-hidden />
        Add a decision
      </Button>
    );
  }

  return (
    <Input
      autoFocus
      aria-label="Add a decision"
      placeholder="Add a decision"
      value={draft}
      disabled={isLocked}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim() === '') {
          setDraft(null);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          setDraft(null);
          return;
        }
        if (event.key !== 'Enter' || draft.trim() === '') {
          return;
        }
        event.preventDefault();
        onAdd(draft.trim());
        setDraft('');
      }}
      className="min-w-0"
    />
  );
};
