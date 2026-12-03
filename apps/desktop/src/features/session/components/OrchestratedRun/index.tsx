import { useContext } from 'react';
import { PANE_RHYTHM, PaneShell, TERMINAL_DIM, cn } from '@goodboy/ui';
import type { Session, Workflow, WorkflowRun } from '@goodboy/types';
import { RunWorkTime } from '../AgentTree/RunWorkTime';
import { RunWriteDestination } from '../AgentTree/RunWriteDestination';
import { useRunView } from '../AgentTree/useRunView';
import { RunPageHead } from '../RunPage/RunPageHead';
import { OrchestratedChecklist } from './OrchestratedChecklist';
import { OrchestratedComposer } from './OrchestratedComposer';
import { HintRowStateProvider } from './HintRowStateProvider';
import { OrchestratedGoal } from './OrchestratedGoal';
import { OrchestratedResult } from './OrchestratedResult';
import { OrchestratedRouting } from './OrchestratedRouting';
import { OrchestratedTail } from './OrchestratedTail';
import { PresetChangeAsk } from './PresetChangeAsk';
import { SessionHeadSlotsContext } from '../../sessionHeadSlotsContext';

type Props = {
  readonly session: Session;
  readonly run: WorkflowRun;
  readonly workflow: Workflow;
};

export const OrchestratedRunPage = ({ session, run, workflow }: Props) => {
  const view = useRunView({ session, run, workflow });
  const isInHead = useContext(SessionHeadSlotsContext) !== null;
  const sessionId = session.id;
  const runningStep =
    view.agents.find((agent) => agent.parentAgentId == null && agent.status === 'running') ?? null;
  const phase = view.orchestrator.state.phase;
  const isDone = phase === 'done';
  const composer =
    view.isDiscarded || isDone || phase === 'blocked' ? null : (
      <OrchestratedComposer sessionId={sessionId} run={run} agents={view.agents} />
    );

  const head = <RunPageHead session={session} view={view} stepAgentId={runningStep?.id ?? null} />;

  return (
    <HintRowStateProvider>
      <RunWorkTime sessionId={sessionId} workspaceId={session.workspaceId}>
        {isInHead ? head : null}
        <PaneShell
          page="run"
          {...(!isInHead && { header: head })}
          headerRhythm="section"
          scroll="body"
          animationClassName="motion-safe:animate-fade-in"
          dock={composer}
          dockEdge="space"
        >
          <article
            data-orchestrated-run={run.id}
            aria-label={view.name}
            className={cn(PANE_RHYTHM.groups, 'min-w-0', view.isDiscarded && TERMINAL_DIM)}
          >
            <OrchestratedGoal session={session} view={view} />
            {view.isDiscarded ? null : (
              <RunWriteDestination sessionId={sessionId} workflowRunId={run.id} />
            )}
            <OrchestratedChecklist session={session} view={view} />
            {isDone ? <OrchestratedResult session={session} view={view} /> : null}
            <OrchestratedTail session={session} view={view} />
            {view.isDiscarded ? null : <PresetChangeAsk sessionId={sessionId} run={run} />}
            <OrchestratedRouting sessionId={sessionId} run={run} workflow={workflow} />
          </article>
        </PaneShell>
      </RunWorkTime>
    </HintRowStateProvider>
  );
};
