import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Play } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, MidTruncate, SearchField, appScrollIntoView } from '@goodboy/ui';
import type { RunMenuGroup, RunMenuRow as Row } from '../../runMenuGroupsOf';
import { RunMenuRow } from './RunMenuRow';

type Props = {
  readonly scopeProject: string;
  readonly scopeBranch: string | null;
  readonly groups: ReadonlyArray<RunMenuGroup>;
  readonly isReading: boolean;
  readonly query: string;
  readonly runningCount: number;
  readonly canRunAll: boolean;
  readonly onQueryChange: (query: string) => void;
  readonly onActivate: (params: RowParams) => void;
  readonly onRun: (params: RowParams) => void;
  readonly onStop: (params: RowParams) => void;
  readonly onPin: (params: RowParams) => void;
  readonly onRunAll: () => void;
  readonly onSave: () => void;
};

type RowParams = {
  readonly row: Row;
};

type EmptyParams = {
  readonly isReading: boolean;
  readonly query: string;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLDivElement>;
};

type StepParams = {
  readonly rows: ReadonlyArray<Row>;
  readonly selected: Row | undefined;
  readonly delta: number;
};

const NO_SCRIPTS = 'No scripts in this folder';

const nextRowOf = ({ rows, selected, delta }: StepParams): Row | undefined => {
  if (rows.length === 0) {
    return undefined;
  }
  const index = rows.findIndex((row) => row.script.key === selected?.script.key);
  return rows[(index + delta + rows.length) % rows.length];
};

const emptyLabelOf = ({ isReading, query }: EmptyParams): string => {
  if (isReading) {
    return 'Reading scripts';
  }
  return query.trim() === '' ? NO_SCRIPTS : `No script matches "${query.trim()}"`;
};

export const RunMenuPanel = ({
  scopeProject,
  scopeBranch,
  groups,
  isReading,
  query,
  runningCount,
  canRunAll,
  onQueryChange,
  onActivate,
  onRun,
  onStop,
  onPin,
  onRunAll,
  onSave,
}: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const rows = groups.flatMap((group) => group.rows);
  const selected = rows.find((row) => row.script.key === selectedKey) ?? rows[0];

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  useEffect(() => {
    const key = selected?.script.key;
    const element = Array.from(
      containerRef.current?.querySelectorAll('[data-script-key]') ?? [],
    ).find((candidate) => candidate.getAttribute('data-script-key') === key);
    appScrollIntoView({ element, block: 'nearest' });
  }, [selected?.script.key]);

  const handleKey = ({ event }: KeyParams) => {
    const isField = event.target instanceof HTMLInputElement;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = nextRowOf({ rows, selected, delta: event.key === 'ArrowDown' ? 1 : -1 });
      setSelectedKey(next?.script.key ?? null);
      return;
    }
    if (event.key === 'Enter') {
      if (event.target instanceof HTMLButtonElement || selected === undefined) {
        return;
      }
      event.preventDefault();
      onActivate({ row: selected });
      return;
    }
    if (isField || event.metaKey || event.ctrlKey || event.altKey || selected === undefined) {
      return;
    }
    if (event.key === '/') {
      event.preventDefault();
      searchRef.current?.focus();
      return;
    }
    const key = event.key.toLocaleLowerCase();
    if (key === 'p') {
      event.preventDefault();
      onPin({ row: selected });
    }
    if (key === 'x' && selected.lastRun?.glyph === 'running') {
      event.preventDefault();
      onStop({ row: selected });
    }
    if (key === 'r') {
      event.preventDefault();
      onRun({ row: selected });
    }
  };

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      onKeyDown={(event) => handleKey({ event })}
      className="flex flex-col gap-tight p-default outline-none"
    >
      <div className="flex min-w-0 gap-tight text-meta text-muted-foreground">
        <span className="shrink-0">{scopeProject}</span>
        {scopeBranch === null ? null : (
          <>
            <span aria-hidden>·</span>
            <MidTruncate name={scopeBranch} />
          </>
        )}
      </div>
      <SearchField
        inputRef={searchRef}
        ariaLabel="Find a script"
        placeholder="Find a script"
        value={query}
        onChange={onQueryChange}
        hint={<kbd className="text-meta text-faint-foreground">/</kbd>}
      />
      {canRunAll ? (
        <Button variant="ghost" size="sm" onClick={onRunAll} className="justify-start">
          <Play size={ICON_SIZE.row} aria-hidden />
          Run all services
        </Button>
      ) : null}
      <div role="listbox" aria-label="Scripts" className="flex flex-col gap-tight">
        {rows.length === 0 ? (
          <p className="px-2 py-1 text-meta text-muted-foreground">
            {emptyLabelOf({ isReading, query })}
          </p>
        ) : null}
        {groups.map((group) => (
          <div key={group.id} role="group" aria-label={group.label} className="flex flex-col">
            <div className="flex items-center justify-between px-2 py-1 text-meta text-muted-foreground">
              <span>{group.label}</span>
              <span className="tabular-nums">{group.rows.length}</span>
            </div>
            {group.rows.map((row) => (
              <RunMenuRow
                key={row.script.key}
                row={row}
                isSelected={row.script.key === selected?.script.key}
                onSelect={() => setSelectedKey(row.script.key)}
                onActivate={() => onActivate({ row })}
                onRun={() => onRun({ row })}
                onStop={() => onStop({ row })}
                onPin={() => onPin({ row })}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onSave}>
          Save a command
        </Button>
        {runningCount === 0 ? null : (
          <span className="text-meta text-muted-foreground">{`${runningCount} running`}</span>
        )}
      </div>
    </div>
  );
};
