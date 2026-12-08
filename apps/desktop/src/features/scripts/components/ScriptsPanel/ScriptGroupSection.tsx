import { useId, type ReactNode } from 'react';
import { ChevronRight, RefreshCw } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, IconButton, FOCUS_RING, MidTruncate } from '@goodboy/ui';
import { SCRIPT_ROW_CELL } from '../ScriptRow/scriptRowCells';
import type { SessionScriptGroup } from '../../buildSessionScripts';

type Props = {
  readonly group: SessionScriptGroup;
  readonly isCollapsed: boolean;
  readonly isRefreshing: boolean;
  readonly editor: ReactNode;
  readonly note: ReactNode;
  readonly action: ReactNode;
  readonly children: ReactNode;
  readonly onToggle: () => void;
  readonly onRefresh: () => void;
};

export const ScriptGroupSection = ({
  group,
  isCollapsed,
  isRefreshing,
  editor,
  note,
  action,
  children,
  onToggle,
  onRefresh,
}: Props) => {
  const bodyId = useId();
  const label = group.branch === '' ? group.projectName : `${group.projectName} · ${group.branch}`;

  return (
    <section aria-label={label} className="group flex flex-col gap-1">
      <header className="flex h-8 items-center gap-tight px-2">
        <button
          type="button"
          aria-expanded={!isCollapsed}
          aria-controls={bodyId}
          onClick={onToggle}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-tight rounded-sm text-left',
            FOCUS_RING,
          )}
        >
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            className={cn(
              'shrink-0 text-faint-foreground motion-safe:transition-transform',
              !isCollapsed && 'rotate-90',
            )}
          />
          <span className="truncate text-ui text-foreground">{group.projectName}</span>
          {group.branch === '' ? null : (
            <span className="flex min-w-0 items-center text-meta text-faint-foreground">
              <MidTruncate name={group.branch} />
            </span>
          )}
        </button>
        {isCollapsed ? null : action}
        {group.isReady ? (
          <span className={cn(SCRIPT_ROW_CELL.action, SCRIPT_ROW_CELL.resting)}>
            <IconButton
              variant="ghost"
              icon={RefreshCw}
              iconSize={ICON_SIZE.row}
              label={`Read ${group.projectName} scripts again`}
              busy={isRefreshing}
              onClick={onRefresh}
            />
          </span>
        ) : null}
      </header>
      {isCollapsed ? null : (
        <div id={bodyId} className="flex flex-col gap-0.5">
          {editor}
          {children}
          {note}
        </div>
      )}
    </section>
  );
};
