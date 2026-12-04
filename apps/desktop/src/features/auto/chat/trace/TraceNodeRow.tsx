import type { AgentId } from '@goodboy/types';
import { Button, TruncatedText, cn, tintClasses } from '@goodboy/ui';
import { AgentKindChip } from '../../../../shared/components/AgentKindChip';
import { DelegationClock } from '../DelegationClock';
import { traceToneOf } from './traceToneOf';
import type { TraceNode } from './traceTypes';

type Props = {
  readonly node: TraceNode;
  readonly onOpen: (agentId: AgentId) => void;
};

export const TraceNodeRow = ({ node, onOpen }: Props) => {
  const tone = tintClasses(traceToneOf({ state: node.state }));
  const isRunning = node.state === 'running';
  const facts = [
    node.changedFileCount === 0
      ? null
      : `${node.changedFileCount} ${node.changedFileCount === 1 ? 'file' : 'files'}`,
    node.checksText,
  ].filter((fact): fact is string => fact !== null);
  return (
    <div
      data-trace-node={node.delegationId}
      data-state={node.state}
      className={cn(
        'flex min-w-0 flex-col gap-1 rounded-lg px-3 py-1 text-meta',
        isRunning && tone.bgSoft,
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className={cn(
            'size-2 shrink-0 rounded-full',
            node.state === 'waiting' ? 'bg-fill' : tone.dot,
            isRunning && 'motion-safe:animate-soft-pulse',
          )}
        />
        <span className="shrink-0 tabular-nums text-faint-foreground">{node.step.label}</span>
        <AgentKindChip kind={node.role} density="glyph" />
        <span className="shrink-0 text-muted-foreground">{node.roleLabel}</span>
        <TruncatedText className="min-w-0 flex-1 truncate text-foreground" tooltip={node.title}>
          {node.title}
        </TruncatedText>
        {node.repo === null ? null : (
          <span className="shrink-0 text-faint-foreground">{node.repo}</span>
        )}
        {node.word === '' ? null : <span className={cn('shrink-0', tone.text)}>{node.word}</span>}
        <span className="flex w-16 shrink-0 justify-end">
          <DelegationClock agentId={node.childAgentId} isLive={node.isLive} />
        </span>
      </span>
      {node.said === null || node.state === 'waiting' ? null : (
        <TruncatedText className="w-full min-w-0 text-muted-foreground" tooltip={node.said}>
          {node.said}
        </TruncatedText>
      )}
      {node.needs === null ? null : (
        <TruncatedText className="w-full min-w-0 text-muted-foreground" tooltip={node.needs}>
          {`needs ${node.needs}`}
        </TruncatedText>
      )}
      {node.state === 'waiting' ? null : (
        <span className="flex min-w-0 items-center gap-2 text-faint-foreground">
          {facts.map((fact) => (
            <span key={fact} className="min-w-0 truncate">
              {fact}
            </span>
          ))}
          <span className="flex-1" />
          <Button variant="quiet" size="xs" onClick={() => onOpen(node.childAgentId)}>
            Transcript
          </Button>
        </span>
      )}
    </div>
  );
};
