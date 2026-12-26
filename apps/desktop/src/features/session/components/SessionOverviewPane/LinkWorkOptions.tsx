import { cn, Eyebrow } from '@goodboy/ui';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { useNow } from '../../../../shared/hooks/useNow';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { linkOptionIdOf } from './linkOptionIdOf';
import { LINKED_LABEL } from './linkScope';
import type { LinkWorkRow } from './linkWorkRows';

type Props = {
  readonly listId: string;
  readonly rows: ReadonlyArray<LinkWorkRow>;
  readonly activeKey: string | null;
  readonly onPoint: (index: number) => void;
  readonly onPick: (row: LinkWorkRow) => void;
};

type MetaParams = {
  readonly row: LinkWorkRow;
  readonly now: number;
};

const SECTION_TITLE: Readonly<Record<LinkWorkRow['section'], string>> = {
  inbox: 'From Tasks',
  results: 'Results',
  paste: 'Paste',
};

const rowMeta = ({ row, now }: MetaParams): string => {
  if (row.isLinked) {
    return LINKED_LABEL;
  }
  if (row.section === 'inbox') {
    return formatAge({ from: row.updatedAt, now });
  }
  if (row.section === 'paste') {
    return 'Link this URL';
  }
  return row.status;
};

export const LinkWorkOptions = ({ listId, rows, activeKey, onPoint, onPick }: Props) => {
  const now = useNow(30_000);
  return (
    <ul id={listId} role="listbox" aria-label="Work to link" className="flex flex-col">
      {rows.flatMap((row, index) => [
        ...(index === 0 || rows[index - 1]?.section !== row.section
          ? [
              <li
                key={`section:${row.section}`}
                role="presentation"
                className="flex h-7 items-end px-3"
              >
                <Eyebrow label={SECTION_TITLE[row.section]} />
              </li>,
            ]
          : []),
        <li
          key={row.key}
          id={linkOptionIdOf({ listId, key: row.key })}
          role="option"
          aria-selected={row.key === activeKey}
          aria-label={
            row.section === 'paste'
              ? `Link ${row.task.identifier}`
              : `${row.task.title} (${row.task.identifier})`
          }
          className={cn(
            'flex h-9 cursor-pointer items-center gap-tight rounded-sm px-3 text-body',
            row.key === activeKey ? 'bg-selected' : 'hover:bg-hover',
          )}
          onMouseMove={() => onPoint(index)}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            onPoint(index);
            onPick(row);
          }}
        >
          <IntegrationGlyph provider={row.task.provider} size="xs" />
          <span className="w-(--linked-key) shrink-0 truncate text-code text-muted-foreground">
            {row.task.identifier}
          </span>
          <span className="min-w-0 flex-1 truncate text-foreground">{row.task.title}</span>
          <span className="shrink-0 text-meta text-faint-foreground">{rowMeta({ row, now })}</span>
        </li>,
      ])}
    </ul>
  );
};
