import { useState } from 'react';
import { cn } from '@goodboy/ui';
import { InlineCode } from './InlineCode';

export const TaskBlock = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex flex-col gap-1">
      <span className="text-eyebrow text-faint-foreground">Task</span>
      <p className={cn('text-ui text-muted-foreground', isOpen ? '' : 'line-clamp-2')}>
        The included list inside the white <InlineCode>DrawerCard</InlineCode> has no list styling,
        so the bullets hang outside the card. Make them sit inside the card, aligned with its
        content: add <InlineCode>list-disc</InlineCode> and a left padding token, as in{' '}
        <InlineCode>Notes.tsx:19</InlineCode>. Use only design token classes. Make one new commit
        and report the classes and the check results.
      </p>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="w-fit text-meta text-muted-foreground hover:text-foreground"
      >
        {isOpen ? 'Less' : 'More'}
      </button>
    </div>
  );
};
