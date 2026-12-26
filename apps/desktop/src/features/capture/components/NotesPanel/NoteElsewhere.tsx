import { useState } from 'react';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NoteMore } from './NoteMore';
import { NoteRow } from './NoteRow';
import { NoteSection } from './NoteSection';

type Props = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

const LABEL = 'Late in other workspaces';
const SHOWN = 3;

export const NoteElsewhere = ({ entries, now }: Props) => {
  const [isAll, setIsAll] = useState(false);
  const workspaces = useAppStore((state) => state.workspaces);
  if (entries.length === 0) {
    return null;
  }
  const shown = isAll ? entries : entries.slice(0, SHOWN);
  return (
    <NoteSection id="elsewhere" label={LABEL} isLate>
      <ul aria-label={LABEL} className="flex min-w-0 flex-col">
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
          what="late in other workspaces"
          onShow={() => setIsAll(true)}
        />
      )}
    </NoteSection>
  );
};
