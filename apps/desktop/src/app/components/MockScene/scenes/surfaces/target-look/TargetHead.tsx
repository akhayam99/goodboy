import { IconButton, ICON_SIZE, StatusDot } from '@goodboy/ui';
import { ChevronDown, Ellipsis } from '@goodboy/ui/icons';
import { AgentKindChip } from '../../../../../../shared/components/AgentKindChip';
import type { AgentKind } from '../../../../../../features/session/agent-kind';

type Props = {
  readonly sessionTitle: string;
  readonly runTitle: string;
  readonly agentTitle: string | null;
  readonly kind: AgentKind;
  readonly stateLabel: string;
  readonly isDone: boolean;
  readonly spend: string | null;
};

export const TargetHead = ({
  sessionTitle,
  runTitle,
  agentTitle,
  kind,
  stateLabel,
  isDone,
  spend,
}: Props) => (
  <>
    <header className="flex h-11 items-center gap-2 px-3 text-ui">
      <button
        type="button"
        title={sessionTitle}
        className="min-w-0 max-w-64 truncate text-muted-foreground hover:text-foreground"
      >
        {sessionTitle}
      </button>
      <span aria-hidden className="text-faint-foreground">
        /
      </span>
      {agentTitle === null ? (
        <button
          type="button"
          title={runTitle}
          aria-label={`Switch run, ${runTitle}`}
          aria-haspopup="menu"
          className="flex min-w-0 items-center gap-1 text-row text-foreground"
        >
          <span className="truncate">{runTitle}</span>
          <ChevronDown
            size={ICON_SIZE.row}
            className="shrink-0 text-muted-foreground"
            aria-hidden
          />
        </button>
      ) : (
        <>
          <button
            type="button"
            title={runTitle}
            className="min-w-0 truncate text-muted-foreground hover:text-foreground"
          >
            {runTitle}
          </button>
          <span aria-hidden className="text-faint-foreground">
            /
          </span>
          <button
            type="button"
            title={agentTitle}
            className="min-w-0 truncate text-row text-foreground hover:text-muted-foreground"
          >
            {agentTitle}
          </button>
        </>
      )}
      <AgentKindChip kind={kind} density="bare" />
      <span className="flex-1" />
      <span className="flex items-center gap-2 text-meta text-muted-foreground">
        <StatusDot tone={isDone ? 'success' : 'neutral'} size="sm" />
        {stateLabel}
      </span>
      {spend === null ? null : (
        <button
          type="button"
          aria-label={`Spend ${spend}`}
          className="h-6 rounded-md px-2 text-meta tabular-nums text-foreground ring-1 ring-border-soft hover:bg-hover"
        >
          {spend}
        </button>
      )}
      <IconButton icon={Ellipsis} label="More" size="xs" iconSize={ICON_SIZE.control} />
    </header>
  </>
);
