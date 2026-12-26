import { useRef } from 'react';
import type { ReminderEntry } from '@goodboy/types';
import { useVirtualRows } from '../../../../shared/hooks/useVirtualRows';
import { NoteRow } from './NoteRow';

type Props = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
  readonly label: string;
};

const ROW_PX = 36;
const VIRTUAL_FROM = 60;

export const NoteRows = ({ entries, now, label }: Props) => {
  const listRef = useRef<HTMLUListElement>(null);
  const isVirtual = entries.length > VIRTUAL_FROM;
  const { start, end } = useVirtualRows({
    count: entries.length,
    rowHeight: ROW_PX,
    anchorRef: listRef,
    isEnabled: isVirtual,
  });
  return (
    <ul
      ref={listRef}
      aria-label={label}
      className="flex min-w-0 flex-col"
      style={
        isVirtual
          ? { paddingTop: start * ROW_PX, paddingBottom: (entries.length - end) * ROW_PX }
          : undefined
      }
    >
      {entries.slice(start, end).map((entry) => (
        <NoteRow key={entry.id} entry={entry} now={now} />
      ))}
    </ul>
  );
};
