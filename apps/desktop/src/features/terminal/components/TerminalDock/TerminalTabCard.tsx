import { StateDot, TruncatedText, cn } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { HoverCard } from '../../../../shared/components/HoverCard';
import { terminalRunNoteOf } from '../../terminalRunNoteOf';
import { terminalTabCardRowsOf, type TerminalCardSubject } from '../../terminalTabCardRowsOf';
import { terminalTabStateWords, type TerminalTabState } from '../../terminalTabStateOf';
import type { TerminalExit } from '../../terminalActivityOf';
import { PortLinkButton } from '../../../browser/PortLinkButton';

type Props = {
  readonly anchor: HTMLElement | null;
  readonly terminal: TerminalCardSubject;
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
  const { tab } = terminal;
  const rows = terminalTabCardRowsOf({ terminal, command, now: Date.now() });
  const sessionId = tab.owner.kind === 'session' ? tab.owner.sessionId : pageSessionId;
  const words = terminalTabStateWords({ state, exit, tab });
  const run = useAppStore((store) => store.terminalRuns[tab.id]);
  const note = terminalRunNoteOf({ run });

  return (
    <HoverCard
      anchor={anchor}
      contentKey={`${tab.id}:${ports.length}:${run?.phase ?? ''}`}
      testId="terminal-tab-card"
      onKeep={onKeep}
      onLeave={onLeave}
      onClose={onClose}
    >
      <div className="flex min-w-0 items-center gap-2">
        <StateDot state={state} label={words} />
        <span className="min-w-0 flex-1 truncate text-ui text-foreground">{tab.title}</span>
        <span className="shrink-0 text-faint-foreground">{words}</span>
      </div>
      {note === null ? null : (
        <div role="status" className="flex min-w-0 flex-col gap-1">
          <p className="text-foreground">{note.text}</p>
          {note.lines.length === 0 ? null : (
            <pre className="min-w-0 overflow-hidden whitespace-pre-wrap break-words font-mono text-meta text-muted-foreground">
              {note.lines.join('\n')}
            </pre>
          )}
        </div>
      )}
      <dl className="grid grid-cols-[fit-content(30%)_minmax(0,1fr)] gap-x-3 gap-y-1">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="truncate text-muted-foreground">{row.label}</dt>
            <TruncatedText
              as="dd"
              className={cn('min-w-0 text-foreground', row.isMono && 'font-mono')}
            >
              {row.value}
            </TruncatedText>
          </div>
        ))}
        {ports.length === 0 ? null : (
          <div className="contents">
            <dt className="truncate text-muted-foreground">Listening on</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-1">
              {ports.map((port) => (
                <PortLinkButton key={port} port={port} sessionId={sessionId} />
              ))}
            </dd>
          </div>
        )}
      </dl>
    </HoverCard>
  );
};
