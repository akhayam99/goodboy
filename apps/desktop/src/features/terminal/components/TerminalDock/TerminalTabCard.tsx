import { useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  FLOATING_SURFACE,
  POPOVER_WIDTH_PX,
  StateDot,
  cn,
  useCloseOnOutsidePointer,
  useEscapeLayer,
  useFloatingPlace,
  useHoverSurface,
} from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { openWebLink } from '../../../browser/openWebLink';
import { ownBrowserClickWord } from '../../../browser/ownBrowserClickWord';
import type { DockTerminal } from '../../dockTerminalsOf';
import { terminalTabCardRowsOf } from '../../terminalTabCardRowsOf';
import { terminalTabStateWords, type TerminalTabState } from '../../terminalTabStateOf';
import type { TerminalExit } from '../../terminalActivityOf';

const GAP = 8;
const EDGE = 8;

type Props = {
  readonly anchor: HTMLElement | null;
  readonly terminal: DockTerminal;
  readonly state: TerminalTabState;
  readonly exit: TerminalExit | undefined;
  readonly command: string | null;
  readonly ports: ReadonlyArray<number>;
  readonly pageSessionId: SessionId | null;
  readonly onKeep: () => void;
  readonly onLeave: () => void;
  readonly onClose: () => void;
};

export const TerminalTabCard = ({
  anchor,
  terminal,
  state,
  exit,
  command,
  ports,
  pageSessionId,
  onKeep,
  onLeave,
  onClose,
}: Props) => {
  const isShown = anchor !== null && anchor.isConnected;
  const cardRef = useRef<HTMLDivElement | null>(null);
  useEscapeLayer(onClose, isShown);
  useHoverSurface({ isActive: isShown });
  useCloseOnOutsidePointer({ isActive: isShown, anchorRef: cardRef, close: onClose });
  const place = useFloatingPlace({
    anchor,
    tipRef: cardRef,
    isActive: isShown,
    side: 'bottom',
    alignment: 'start',
    gap: GAP,
    edge: EDGE,
    contentKey: `${terminal.tab.id}:${ports.length}`,
  });

  if (!isShown) {
    return null;
  }

  const { tab } = terminal;
  const rows = terminalTabCardRowsOf({ terminal, command, now: Date.now() });
  const sessionId = tab.owner.kind === 'session' ? tab.owner.sessionId : pageSessionId;

  return createPortal(
    <div
      ref={cardRef}
      role="tooltip"
      data-testid="terminal-tab-card"
      data-hover-surface=""
      onMouseEnter={onKeep}
      onMouseLeave={onLeave}
      style={{
        position: 'fixed',
        width: POPOVER_WIDTH_PX.standard,
        top: place === null ? 0 : place.top,
        left: place === null ? 0 : place.left,
        visibility: place === null ? 'hidden' : 'visible',
      }}
      className={cn(
        FLOATING_SURFACE,
        'z-popover flex flex-col gap-3 p-3 text-meta',
        place !== null && 'motion-safe:animate-popover-in',
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <StateDot state={state} label={terminalTabStateWords({ state, exit, tab })} />
        <span className="min-w-0 flex-1 truncate text-ui text-foreground">{tab.title}</span>
        <span className="shrink-0 text-faint-foreground">
          {terminalTabStateWords({ state, exit, tab })}
        </span>
      </div>
      <dl className="grid grid-cols-[fit-content(30%)_minmax(0,1fr)] gap-x-3 gap-y-1">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="truncate text-muted-foreground">{row.label}</dt>
            <dd
              className={cn('min-w-0 truncate text-foreground', row.isMono && 'font-mono')}
              title={row.value}
            >
              {row.value}
            </dd>
          </div>
        ))}
        {ports.length === 0 ? null : (
          <div className="contents">
            <dt className="truncate text-muted-foreground">Ports</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-1">
              {ports.map((port) => (
                <button
                  key={port}
                  type="button"
                  aria-label={`Open localhost:${port}`}
                  title={`${ownBrowserClickWord()} opens your browser`}
                  onClick={(event) =>
                    void openWebLink({ sessionId, url: `http://localhost:${port}`, event })
                  }
                  className="rounded-sm bg-fill px-2 tabular-nums text-foreground hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {`:${port}`}
                </button>
              ))}
            </dd>
          </div>
        )}
      </dl>
    </div>,
    document.body,
  );
};
