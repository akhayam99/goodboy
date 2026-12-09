import type { PointerEvent } from 'react';
import { Button, DISABLED, ICON_SIZE, Tooltip, cn } from '@goodboy/ui';
import { navEntryToneOf } from '../../../../shared/components/navEntryToneOf';
import type { SessionTool } from './sessionTools';
import type { ToolCount } from './ToolCount';
import { ToolCountMark } from './ToolCountMark';
import { ToolSignalDot } from './ToolSignalDot';
import { toolStateOf } from './toolStateOf';
import type { ToolSignal } from './ToolSignal';

type Props = {
  readonly tool: SessionTool;
  readonly isOpen: boolean;
  readonly isCurrent?: boolean;
  readonly isDisabled?: boolean;
  readonly fact?: string | null;
  readonly count?: ToolCount | null;
  readonly signal: ToolSignal | null;
  readonly tabIndex: number;
  readonly onFocus: () => void;
  readonly onToggle: () => void;
  readonly onDragStart?: (params: DragStartParams) => void;
};

type DragStartParams = {
  readonly event: PointerEvent<HTMLElement>;
};

const LIT_TILE = 'aria-pressed:bg-selected aria-pressed:text-foreground';

export const SessionToolButton = ({
  tool,
  isOpen,
  isCurrent = false,
  isDisabled = false,
  fact = null,
  count = null,
  signal,
  tabIndex,
  onFocus,
  onToggle,
  onDragStart,
}: Props) => {
  const name = tool.label;
  const state = toolStateOf({ isOpen, isCurrent });
  const named = fact === null ? name : `${name}, ${fact}`;
  const label = signal === null ? named : `${named}, ${signal.note}`;
  const tone = navEntryToneOf({ icon: tool.icon });
  const isLit = isOpen || isCurrent;
  const isInert = isCurrent || isDisabled;
  const Icon = tool.icon;
  return (
    <span
      data-slot="session-tool"
      data-state={state}
      data-rail-drag={onDragStart === undefined || isInert ? undefined : tool.pane}
      onPointerDown={
        onDragStart === undefined || isInert ? undefined : (event) => onDragStart({ event })
      }
      className="relative flex"
    >
      <Tooltip
        content={`${label}. ${tool.meaning}`}
        {...(tool.shortcut === undefined ? {} : { shortcut: tool.shortcut })}
        side="bottom"
      >
        <Button
          variant="quiet"
          size="sm"
          aria-label={label}
          aria-pressed={isLit}
          aria-current={isCurrent ? 'page' : undefined}
          aria-disabled={isDisabled ? true : undefined}
          tabIndex={tabIndex}
          data-testid={`pane-toggle-${tool.pane}`}
          data-icon-tone={isLit ? tone : undefined}
          className={cn(LIT_TILE, 'shrink-0 gap-1 px-2 font-normal', isDisabled && DISABLED)}
          onFocus={onFocus}
          onClick={isInert ? undefined : onToggle}
        >
          <span data-slot="tool-icon" className="relative flex">
            <Icon size={ICON_SIZE.row} aria-hidden />
            <span
              data-slot="tool-glyph"
              className="pointer-events-none absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2"
            >
              {signal === null ? null : <ToolSignalDot signal={signal} />}
            </span>
          </span>
          <span
            aria-hidden
            data-slot="tool-caption"
            className="hidden text-chip @min-chrome-wide/topbar:inline"
          >
            {tool.label}
          </span>
          {count === null ? null : <ToolCountMark count={count} />}
        </Button>
      </Tooltip>
    </span>
  );
};
