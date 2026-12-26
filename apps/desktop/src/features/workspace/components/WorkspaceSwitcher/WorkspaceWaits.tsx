import { StatusDot, TruncatedText } from '@goodboy/ui';
import type { WorkspaceWait } from './workspaceWaitOf';

type Props = {
  readonly wait: WorkspaceWait;
};

export const WorkspaceWaits = ({ wait }: Props) => (
  <span
    data-workspace-wait={wait.tone ?? 'none'}
    className="flex min-w-0 max-w-1/2 shrink-0 items-center gap-1 text-meta text-muted-foreground"
  >
    {wait.tone === null ? null : <StatusDot tone={wait.tone} size="sm" className="shrink-0" />}
    <TruncatedText className="min-w-0">{wait.words}</TruncatedText>
  </span>
);
