import { useState } from 'react';
import { Disclosure } from '@goodboy/ui';
import { Eye } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { VoiceTurnItem } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { ReadRow } from './ReadRow';

type ReadItem = Extract<VoiceTurnItem, { readonly kind: 'read' }>;

type Props = {
  readonly reads: ReadonlyArray<ReadItem>;
  readonly isWorking: boolean;
};

export const WorkGroup = ({ reads, isWorking }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const last = reads[reads.length - 1];
  const title =
    isWorking && last !== undefined
      ? `Looking at ${last.label.toLowerCase()}`
      : `Looked at ${countNoun({ count: reads.length, one: 'thing' })}`;
  return (
    <Disclosure
      testId="assistant-work"
      isOpen={isOpen}
      onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
      triggerClassName="text-meta text-faint-foreground"
      label={
        <span className="flex min-w-0 items-center gap-1">
          <Eye size={ICON_SIZE.row} aria-hidden />
          <span>{title}</span>
        </span>
      }
    >
      <ul className="flex min-w-0 flex-col gap-1 pb-2">
        {reads.map((read, index) => (
          <ReadRow key={`${read.tool}-${index}`} read={read} />
        ))}
      </ul>
    </Disclosure>
  );
};
