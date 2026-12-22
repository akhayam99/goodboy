import { useMemo, useState } from 'react';
import { cn, tintClasses, Tooltip, WorkNode, type WorkNodeState, Eyebrow } from '@goodboy/ui';
import { toolActOf } from '../../utils/toolActOf';
import type { AgentId, ProviderRunId, SessionId } from '@goodboy/types';
import type { TranscriptItem } from '../../utils/transcript-items';
import { formatDuration } from '../../../../shared/utils/time/formatDuration';
import { useElapsedMs } from '../../../../shared/hooks/useElapsedMs';
import { toolStatus, type PermissionState, type ToolStatus } from '../../utils/toolStatus';
import { TranscriptDisclosure } from '../TranscriptDisclosure';
import { TranscriptRowHeader } from '../TranscriptRowHeader';
import { commandToolOf } from '../../utils/commandToolOf';
import { CommandToolBody } from './CommandToolBody';
import { StructuredData } from './StructuredData';
import { hasImagePath } from './hasImagePath';
import { Section } from './Section';

type Props = {
  readonly item: Extract<TranscriptItem, { kind: 'tool_call' }>;
  readonly activeRunId?: ProviderRunId | null;
  readonly permission?: PermissionState;
  readonly sessionId?: SessionId | null;
  readonly agentId?: AgentId | null;
  readonly workingDir?: string | null;
};

const dangerTint = tintClasses('danger');

const NODE_STATE_FOR: Record<ToolStatus, WorkNodeState> = {
  running: 'running',
  done: 'done',
  failed: 'failed',
  approval: 'approval',
  stopped: 'stopped',
  denied: 'skipped',
};

const NODE_LABEL_FOR: Record<ToolStatus, string> = {
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
  approval: 'Needs permission',
  stopped: 'Stopped',
  denied: 'Denied',
};

export const ToolCallCard = ({
  item,
  activeRunId,
  permission,
  sessionId = null,
  agentId = null,
  workingDir = null,
}: Props) => {
  const commandTool = useMemo(() => commandToolOf({ item }), [item]);
  const hasInputImages = useMemo(() => hasImagePath({ data: item.input }), [item.input]);
  const hasOutputImages = useMemo(() => hasImagePath({ data: item.output }), [item.output]);
  const [open, setOpen] = useState(false);
  const [rawMode, setRawMode] = useState(false);
  const status = toolStatus({ item, activeRunId, permission });
  const running = status === 'running';
  const elapsedMs = useElapsedMs({
    isRunning: running,
    startedAt: item.startedAt,
    endedAt: item.endedAt,
  });
  const duration =
    status === 'approval' || elapsedMs == null ? null : formatDuration({ durationMs: elapsedMs });

  return (
    <TranscriptDisclosure
      tone="neutral"
      open={open}
      bodyClassName="gap-2"
      header={
        <TranscriptRowHeader
          grouped
          tone="neutral"
          icon={
            <span data-testid="tool-state-icon" data-node-state={status} className="shrink-0">
              <WorkNode
                size="sm"
                state={NODE_STATE_FOR[status]}
                mark={{ kind: 'dot' }}
                label={NODE_LABEL_FOR[status]}
              />
            </span>
          }
          open={open}
          onToggle={() => setOpen((value) => !value)}
          preview={
            <span className="flex min-w-0 items-center gap-2">
              <Tooltip content={item.toolName}>
                <span className="truncate text-muted-foreground">{toolActOf({ item })}</span>
              </Tooltip>
              {status === 'failed' && (
                <Eyebrow label="error" className={cn('shrink-0', dangerTint.text)} />
              )}
            </span>
          }
          meta={duration ?? undefined}
        />
      }
    >
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => setRawMode((value) => !value)}
          data-testid="raw-toggle"
          className="rounded-full px-2 py-0.5 text-chip text-faint-foreground hover:bg-hover hover:text-foreground"
        >
          {rawMode ? 'structured' : 'raw json'}
        </button>
      </div>
      {rawMode ? (
        <>
          <Section label="input">
            <pre className="min-w-0 whitespace-pre-wrap break-words text-code text-muted-foreground">
              {JSON.stringify(item.input, null, 2)}
            </pre>
          </Section>
          {item.ended ? (
            <Section label="output">
              <pre className="min-w-0 whitespace-pre-wrap break-words text-code text-muted-foreground">
                {JSON.stringify(item.output, null, 2)}
              </pre>
            </Section>
          ) : null}
        </>
      ) : commandTool !== null && !hasInputImages ? (
        <>
          <CommandToolBody
            tool={commandTool}
            isError={item.isError}
            sessionId={sessionId}
            agentId={agentId}
            workingDir={workingDir}
          />
          {item.ended && commandTool.output === null ? (
            <Section label="output">
              <div className="min-w-0 text-meta">
                <StructuredData data={item.output} label="output" hasImages={hasOutputImages} />
              </div>
            </Section>
          ) : null}
        </>
      ) : (
        <>
          <Section label="input">
            <div className="min-w-0 text-meta">
              <StructuredData data={item.input} label="input" hasImages={hasInputImages} />
            </div>
          </Section>
          {item.ended ? (
            <Section label="output">
              <div className="min-w-0 text-meta">
                <StructuredData data={item.output} label="output" hasImages={hasOutputImages} />
              </div>
            </Section>
          ) : null}
        </>
      )}
    </TranscriptDisclosure>
  );
};
