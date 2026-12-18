import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useRailToolDrag } from '../../hooks/useRailToolDrag';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectBrowserTabCount } from '../../../../store/slices/browser/selectBrowserTabCount';
import { selectDetailDrawer } from '../../../../store/slices/drawer/selectDetailDrawer';
import { shellPanelsOf } from '../../../../store/slices/drawer/shellPanelsOf';
import { monitoringAttentionOf } from '../../../monitoring/monitoringAttentionOf';
import { monitoringSignalOf } from '../../../monitoring/monitoringSignalOf';
import { runningTerminalCount } from '../../../terminal/runningTerminalCount';
import { portsFactOf } from './portsFactOf';
import { RAIL_TOOLS, type RailToolId } from './sessionTools';
import { SessionToolButton } from './SessionToolButton';
import { railFocusMemo } from './railFocusMemo';
import { toggleRailTool } from './toggleRailTool';
import { toolbarIndexAfter } from './toolbarIndexAfter';
import { toolFactOf } from './toolFactOf';
import { toolCountOf } from './toolCountOf';
import type { ToolSignal } from './ToolSignal';

type Props = {
  readonly sessionId: SessionId | null;
  readonly terminalSignal: ToolSignal | null;
};

type DragStartParams = {
  readonly event: PointerEvent<HTMLElement>;
};

type IndexParams = {
  readonly index: number;
};

const isFocusOnBody = (): boolean =>
  document.activeElement === null || document.activeElement === document.body;

export const ToolRailFrame = ({ sessionId, terminalSignal }: Props) => {
  const gridKinds = useAppStore((state) =>
    shellPanelsOf({ state })
      .tools.flat()
      .map((panel) => panel.kind)
      .join(' '),
  );
  const detailKind = useAppStore((state) =>
    state.appStudio === null ? (selectDetailDrawer({ state })?.kind ?? null) : null,
  );
  const runningCount = useAppStore((state) => runningTerminalCount({ tabs: state.terminalTabs }));
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const tabCount = useAppStore((state) => selectBrowserTabCount({ state, workspaceId }));
  const itemCount = useAppStore((state) =>
    sessionId === null ? 0 : (state.monitorSessionCounts[sessionId] ?? 0),
  );
  const portsFact = useAppStore((state) =>
    portsFactOf({
      monitoring: monitoringSignalOf({ state }),
      itemCount,
      alerts: monitoringAttentionOf({ state }),
    }),
  );
  const hasAttention = useAppStore((state) => monitoringAttentionOf({ state }).length > 0);
  const drag = useRailToolDrag({ sessionId });
  const tools = sessionId === null ? RAIL_TOOLS.filter((tool) => tool.pane !== 'ask') : RAIL_TOOLS;
  const count = tools.length;
  const [focusIndex, setFocusIndex] = useState(() =>
    Math.max(
      0,
      tools.findIndex((tool) => tool.pane === railFocusMemo.pane),
    ),
  );
  const activeIndex = Math.min(focusIndex, count - 1);
  const railRef = useRef<HTMLDivElement | null>(null);
  const activePaneRef = useRef<RailToolId | null>(null);
  activePaneRef.current = tools[activeIndex]?.pane ?? null;
  useLayoutEffect(() => {
    const rail = railRef.current;
    const isOnDrawerEdge = rail !== null && rail.closest('[data-footer-bar]') !== null;
    if (railFocusMemo.hasFocus) {
      railFocusMemo.hasFocus = false;
      rail
        ?.querySelector<HTMLButtonElement>(`[data-testid="pane-toggle-${activePaneRef.current}"]`)
        ?.focus();
    }
    return () => {
      railFocusMemo.pane = activePaneRef.current;
      const isReturnFromDrawer = isOnDrawerEdge && railFocusMemo.isDrawerOpener && isFocusOnBody();
      railFocusMemo.hasFocus =
        (rail !== null && rail.contains(document.activeElement)) || isReturnFromDrawer;
      if (isReturnFromDrawer) {
        railFocusMemo.isDrawerOpener = false;
      }
      queueMicrotask(() => {
        railFocusMemo.hasFocus = false;
      });
    };
  }, []);
  const rovingOf = ({ index }: IndexParams) => ({
    tabIndex: index === activeIndex ? 0 : -1,
    onFocus: () => {
      railFocusMemo.pane = tools[index]?.pane ?? null;
      setFocusIndex(index);
    },
  });
  return (
    <div
      ref={railRef}
      role="toolbar"
      aria-label="Tools"
      aria-orientation="horizontal"
      data-testid="session-tools"
      data-tool-rail=""
      data-tauri-drag-region="false"
      onFocus={() => {
        railFocusMemo.isDrawerOpener = false;
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Element && next.closest('[data-drawer-card]') !== null) {
          railFocusMemo.isDrawerOpener = true;
        }
      }}
      onKeyDown={(event) => {
        const next = toolbarIndexAfter({ key: event.key, from: activeIndex, count });
        if (next === null) {
          return;
        }
        event.preventDefault();
        setFocusIndex(next);
        event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
      }}
      className="flex shrink-0 items-center gap-0.5"
    >
      {tools.map((tool, index) => {
        const isOpen = gridKinds.split(' ').includes(tool.pane) || detailKind === tool.pane;
        return (
          <SessionToolButton
            key={tool.pane}
            tool={tool}
            isOpen={isOpen}
            fact={toolFactOf({
              pane: tool.pane,
              runningCount,
              tabCount,
              portsFact,
            })}
            count={toolCountOf({ pane: tool.pane, itemCount, hasAttention })}
            signal={tool.pane === 'terminal' ? terminalSignal : null}
            {...rovingOf({ index })}
            onToggle={() => toggleRailTool({ pane: tool.pane, sessionId })}
            {...(drag === null
              ? {}
              : {
                  onDragStart: ({ event }: DragStartParams) =>
                    drag.start({ event, pane: tool.pane, title: tool.label }),
                })}
          />
        );
      })}
    </div>
  );
};
