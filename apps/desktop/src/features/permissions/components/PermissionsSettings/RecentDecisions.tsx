import { commandPrefix } from '@goodboy/core/permissions';
import type { SessionId } from '@goodboy/types';
import { EmptyLine, ErrorStrip, cn, tintClasses } from '@goodboy/ui';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { RecentDecisions as RecentDecisionReads } from '../../../../shared/hooks/useRecentDecisions';
import type { RecentDecision } from '../../../../shared/lib/permissionAuditList';
import { useNow } from '../../../../shared/hooks/useNow';

type TitleParams = {
  readonly id: SessionId;
};

type Props = {
  readonly reads: RecentDecisionReads;
  readonly titleOf: (params: TitleParams) => string;
};

type WhatParams = {
  readonly decision: RecentDecision;
};

const commandIn = ({ input }: { readonly input: unknown }): string => {
  if (typeof input !== 'object' || input === null) {
    return '';
  }
  const value: unknown = Reflect.get(input, 'command');
  return typeof value === 'string' ? value : '';
};

const whatOf = ({ decision }: WhatParams): string => {
  if (decision.toolName !== 'Bash') {
    return decision.toolName;
  }
  const prefix = commandPrefix({ command: commandIn({ input: decision.input }) });
  return prefix === '' ? 'a command' : prefix;
};

export const RecentDecisions = ({ reads, titleOf }: Props) => {
  const now = useNow(30_000);
  const { decisions, isLoading, error, retry } = reads;

  if (error !== null) {
    return <ErrorStrip labels={['recent decisions']} error={new Error(error)} onRetry={retry} />;
  }
  if (!isLoading && decisions.length === 0) {
    return <EmptyLine>No decisions yet. They appear when an agent asks to use a tool.</EmptyLine>;
  }
  return (
    <ul aria-label="Recent decisions" className="flex flex-col">
      {decisions.map((decision) => (
        <li key={decision.id} className="flex min-w-0 items-center gap-2 py-1 text-meta">
          <span
            className={cn(
              'shrink-0',
              tintClasses(decision.decision === 'allow' ? 'success' : 'danger').text,
            )}
          >
            {decision.decision === 'allow' ? 'Allowed' : 'Denied'}
          </span>
          <span className="min-w-0 truncate font-mono text-foreground">{whatOf({ decision })}</span>
          <span className="min-w-0 truncate text-muted-foreground">
            {`· session "${titleOf({ id: decision.sessionId })}" · ${formatAge({ from: decision.decidedAt, now })}`}
          </span>
        </li>
      ))}
    </ul>
  );
};
