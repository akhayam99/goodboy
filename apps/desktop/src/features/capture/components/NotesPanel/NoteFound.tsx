import { useMemo } from 'react';
import type { ReminderEntry, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { MarkedText } from '../../../../shared/components/MarkedText';
import { noteHitsOf } from '../../noteHitsOf';
import { NoteRow } from './NoteRow';
import { NoteSection } from './NoteSection';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly query: string;
  readonly now: number;
};

const SHOWN = 8;
const MANY = 50;

export const NoteFound = ({ workspaceId, entries, query, now }: Props) => {
  const workspaces = useAppStore((state) => state.workspaces);
  const { hits, more } = useMemo(
    () => noteHitsOf({ entries, query, workspaceId, max: SHOWN }),
    [entries, query, workspaceId],
  );
  if (hits.length === 0) {
    return null;
  }
  return (
    <NoteSection id="found" label="Already in your notes">
      <ul aria-label="Already in your notes" className="flex min-w-0 flex-col">
        {hits.map(({ entry, title, inside }) => (
          <NoteRow
            key={entry.id}
            entry={entry}
            now={now}
            place={
              entry.workspaceId === workspaceId
                ? null
                : (workspaces.find((workspace) => workspace.id === entry.workspaceId)?.name ?? null)
            }
            title={
              <>
                <MarkedText segments={title} />
                {inside === null ? null : (
                  <span className="text-muted-foreground">
                    {' ... '}
                    <MarkedText segments={inside} />
                  </span>
                )}
              </>
            }
          />
        ))}
      </ul>
      {more === 0 ? null : (
        <p className="px-default py-1 text-meta text-muted-foreground">
          {`${more > MANY ? 'Many' : more} more. Write one more word.`}
        </p>
      )}
    </NoteSection>
  );
};
