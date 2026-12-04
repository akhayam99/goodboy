import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { BlockEditor } from '../../session/components/ContextDrawer/BlockEditor';
import type { LeadNoteRow } from './leadNotesRowsOf';

type Props = {
  readonly row: LeadNoteRow;
  readonly onSave: (text: string) => void;
};

export const LeadNoteRowView = ({ row, onSave }: Props) => {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (): void => {
    if (draft !== null && draft !== row.text) {
      onSave(draft);
    }
    setDraft(null);
  };
  return (
    <section data-lead-note={row.heading} className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate text-ui text-foreground">{row.heading}</h3>
        {draft !== null ? null : (
          <Button variant="quiet" size="xs" onClick={() => setDraft(row.text)}>
            {`Edit ${row.heading.toLowerCase()}`}
          </Button>
        )}
      </div>
      {draft === null ? (
        <p className="min-w-0 whitespace-pre-wrap text-meta text-muted-foreground">
          {row.text.trim() === '' ? 'Nothing yet.' : row.text}
        </p>
      ) : (
        <BlockEditor
          value={draft}
          label={row.heading}
          onChange={setDraft}
          onCommit={commit}
          onCancel={() => setDraft(null)}
        />
      )}
    </section>
  );
};
