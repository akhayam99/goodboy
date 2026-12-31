import type { ReactNode } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import { AgentArtifactLink } from './AgentArtifactLink';
import type { ArtifactLinkModel } from './artifactLinksOf';
import type { AgentRetry } from './hooks/useAgentRetry';
import type { BrowserStop } from './hooks/useBrowserStop';
import { NAMES } from '../../../shared/utils/names';
import { tryCountTextOf } from './tryCountTextOf';

type Props = {
  readonly news: string;
  readonly project: string | null;
  readonly facts: ReadonlyArray<string>;
  readonly changes?: ReactNode;
  readonly artifacts: ReadonlyArray<ArtifactLinkModel>;
  readonly triesCount: number;
  readonly isTryOpen: boolean;
  readonly retry: AgentRetry | null;
  readonly stop: BrowserStop | null;
  readonly onToggleTries: () => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const AgentRowNews = ({
  news,
  project,
  facts,
  changes = null,
  artifacts,
  triesCount,
  isTryOpen,
  retry,
  stop,
  onToggleTries,
  onOpenArtifact,
}: Props) => {
  const tryText = tryCountTextOf({ triesCount });
  return (
    <span className="flex min-w-0 items-start gap-x-tight text-ui text-muted-foreground group-hover/agent:text-foreground">
      <span className="flex min-w-0 flex-1 items-baseline gap-x-tight @max-[480px]/agents:flex-wrap">
        <span data-agent-fact="" className="line-clamp-2 min-w-0 wrap-anywhere">
          {project === null ? null : (
            <span className="text-faint-foreground">{`In ${project}. `}</span>
          )}
          {news}
        </span>
        {facts.map((fact) => (
          <span
            key={fact}
            data-agent-app-fact=""
            className="shrink-0 text-meta text-faint-foreground"
          >
            {fact}
          </span>
        ))}
        {changes}
        {artifacts.map((link) => (
          <AgentArtifactLink key={link.artifactId} link={link} onOpen={onOpenArtifact} />
        ))}
        {tryText === null ? null : (
          <Button
            variant="quiet"
            size="xs"
            isFlush
            aria-expanded={isTryOpen}
            className="shrink-0 font-normal text-faint-foreground"
            onClick={onToggleTries}
          >
            {tryText}
            <ChevronRight
              size={ICON_SIZE.row}
              aria-hidden
              className={isTryOpen ? 'rotate-90' : undefined}
            />
          </Button>
        )}
      </span>
      {stop === null ? null : (
        <Button
          variant="quiet"
          size="xs"
          isFlush
          isBusy={stop.isStopping}
          busyLabel={NAMES.stopping}
          className="shrink-0"
          onClick={stop.run}
        >
          {NAMES.stop}
        </Button>
      )}
      {retry === null ? null : (
        <Button
          variant="quiet"
          size="xs"
          isFlush
          isBusy={retry.isRetrying}
          busyLabel="Retrying"
          className="shrink-0"
          onClick={retry.run}
        >
          Retry
        </Button>
      )}
    </span>
  );
};
