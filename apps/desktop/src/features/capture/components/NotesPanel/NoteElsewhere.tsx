import { useState } from 'react';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NoteMore } from './NoteMore';
import { NoteRow } from './NoteRow';
import { NoteSection } from './NoteSection';

type Props = {
  readonly when: 'late' | 'today';
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

const LABELS = {
  late: 'Late in other workspaces',
  today: 'Today in other workspaces',
} as const satisfies Record<Props['when'], string>;
const SHOWN = 3;

export const NoteElsewhere = ({ when, entries, now }: Props) => {
  const [isAll, setIsAll] = useState(false);
  const workspaces = useAppStore((state) => state.workspaces);
  if (entries.length === 0) {
    return null;
  }
  const shown = isAll ? entries : entries.slice(0, SHOWN);
  return (
    <NoteSection id={`elsewhere-${when}`} label={LABELS[when]} isLate={when === 'late'}>
      <ul aria-label={LABELS[when]} className="flex min-w-0 flex-col">
        {shown.map((entry) => (
          <NoteRow
            key={entry.id}
            entry={entry}
            now={now}
            place={workspaces.find((workspace) => workspace.id === entry.workspaceId)?.name ?? null}
          />
        ))}
      </ul>
      {shown.length === entries.length ? null : (
        <NoteMore
          count={entries.length - shown.length}
          what={`${when} in other workspaces`}
          onShow={() => setIsAll(true)}
        />
      )}
    </NoteSection>
  );
};
