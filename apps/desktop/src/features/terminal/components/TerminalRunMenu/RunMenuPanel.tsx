import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Play } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, MidTruncate, SearchField, appScrollIntoView } from '@goodboy/ui';
import type { RunMenuGroup, RunMenuRow as Row } from '../../runMenuGroupsOf';
import { RunMenuGroupView } from './RunMenuGroupView';
import { toggledWith } from './toggledWith';

type Props = {
  readonly scopeProject: string;
  readonly scopeBranch: string | null;
  readonly groups: ReadonlyArray<RunMenuGroup>;
  readonly isReading: boolean;
  readonly query: string;
  readonly runningCount: number;
  readonly canRunAll: boolean;
  readonly endedCount: number;
  readonly onQueryChange: (query: string) => void;
  readonly onActivate: (params: RowParams) => void;
  readonly onRun: (params: RowParams) => void;
  readonly onStop: (params: RowParams) => void;
  readonly onPin: (params: RowParams) => void;
  readonly onEdit: (params: RowParams) => void;
  readonly onDelete: (params: RowParams) => void;
  readonly onRunAll: () => void;
  readonly onStartEnded: () => void;
  readonly onDismissEnded: () => void;
  readonly onOpenPort: (params: PortParams) => void;
  readonly onSave: () => void;
};

type RowParams = {
  readonly row: Row;
};

type PortParams = RowParams & {
  readonly event: MouseEvent<HTMLElement>;
};

type CollapsedParams = {
  readonly group: RunMenuGroup;
  readonly toggled: ReadonlySet<string>;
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

const isCollapsed = ({ group, toggled }: CollapsedParams): boolean =>
  group.isCollapsedByDefault !== toggled.has(group.id);

type EndedLabelParams = {
  readonly count: number;
};

const endedLabelOf = ({ count }: EndedLabelParams): string =>
  count === 1 ? 'Start 1 service that was running' : `Start ${count} services that were running`;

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
  endedCount,
  onQueryChange,
  onActivate,
  onRun,
  onStop,
  onPin,
  onEdit,
  onDelete,
  onRunAll,
  onStartEnded,
  onDismissEnded,
  onOpenPort,
  onSave,
}: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [toggled, setToggled] = useState<ReadonlySet<string>>(() => new Set());
  const hasRows = groups.some((group) => group.rows.length > 0);
  const rows = groups
    .filter((group) => !isCollapsed({ group, toggled }))
    .flatMap((group) => group.rows);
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
      {endedCount > 0 ? (
        <div className="flex items-center justify-between gap-tight">
          <Button
            variant="ghost"
            size="sm"
            onClick={onStartEnded}
            className="min-w-0 justify-start"
          >
            <Play size={ICON_SIZE.row} aria-hidden />
            <span className="truncate">{endedLabelOf({ count: endedCount })}</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={onDismissEnded}>
            Dismiss
          </Button>
        </div>
      ) : null}
      <SearchField
        inputRef={searchRef}
        ariaLabel="Find a script"
        placeholder="Find a script"
        value={query}
        onChange={onQueryChange}
        hint={<kbd className="text-meta text-faint-foreground">/</kbd>}
      />
      {canRunAll && endedCount === 0 ? (
        <Button variant="ghost" size="sm" onClick={onRunAll} className="justify-start">
          <Play size={ICON_SIZE.row} aria-hidden />
          Run all services
        </Button>
      ) : null}
      <div role="listbox" aria-label="Scripts" className="flex flex-col gap-tight">
        {hasRows ? null : (
          <p className="px-2 py-1 text-meta text-muted-foreground">
            {emptyLabelOf({ isReading, query })}
          </p>
        )}
        {groups.map((group) => (
          <RunMenuGroupView
            key={group.id}
            group={group}
            isCollapsed={isCollapsed({ group, toggled })}
            selectedKey={selected?.script.key}
            onToggle={() =>
              setToggled((current) => toggledWith({ toggled: current, id: group.id }))
            }
            onSelect={({ row }) => setSelectedKey(row.script.key)}
            onActivate={onActivate}
            onRun={onRun}
            onStop={onStop}
            onPin={onPin}
            onEdit={onEdit}
            onDelete={onDelete}
            onOpenPort={onOpenPort}
          />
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
