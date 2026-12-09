import { Button, StateDot, TruncatedText } from '@goodboy/ui';
import type { Session, SessionProjectMount } from '@goodboy/types';
import { HoverCard } from '../../../../shared/components/HoverCard';
import { useHoverCardAnchor } from '../../../../shared/hooks/useHoverCardAnchor';
import { useAppStore } from '../../../../store';
import { PortLinkButton } from '../../../browser/PortLinkButton';
import { useRunningHere } from '../../hooks/useRunningHere';

type Props = {
  readonly session: Pick<Session, 'id' | 'workspaceId'>;
  readonly mount: Pick<SessionProjectMount, 'projectId' | 'branch'> | null;
  readonly isActive?: boolean;
};

export const BranchRunningPorts = ({ session, mount, isActive = true }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const hover = useHoverCardAnchor();
  const { target, items } = useRunningHere({
    workspaceId: session.workspaceId,
    projectId: mount?.projectId ?? null,
    branch: mount?.branch ?? null,
    isActive,
  });
  if (target === null || items.length === 0) {
    return null;
  }
  const openMonitoring = (): void => navigate({ studio: { kind: 'monitoring', target } });
  return (
    <span data-branch-ports="" className="inline-flex min-w-0 items-center gap-tight">
      <span aria-hidden>·</span>
      <span {...hover.anchorProps} className="inline-flex shrink-0 items-center gap-1">
        <StateDot state="running" label="Running" isLive />
        <Button
          variant="quiet"
          size="xs"
          className="h-4 px-1"
          aria-label="Open Monitoring on this branch"
          onClick={openMonitoring}
        >
          {`${items.length} running`}
        </Button>
      </span>
      {hover.target === null ? null : (
        <HoverCard
          anchor={hover.target}
          contentKey={items.map((item) => item.key).join(',')}
          testId="branch-ports-card"
          onKeep={hover.keep}
          onLeave={hover.leave}
          onClose={hover.close}
        >
          <span className="text-ui text-foreground">Running on this branch</span>
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.key} className="flex min-w-0 items-center gap-tight">
                <PortLinkButton port={item.port} sessionId={session.id} />
                <TruncatedText className="min-w-0 flex-1 text-foreground">
                  {item.label}
                </TruncatedText>
                {item.word === null ? null : (
                  <span className="shrink-0 text-faint-foreground">{`${item.word} opened it`}</span>
                )}
              </li>
            ))}
          </ul>
        </HoverCard>
      )}
    </span>
  );
};
