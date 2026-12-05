import { useCallback, useMemo, type ReactNode } from 'react';
import { Button, cn, Eyebrow, ICON_SIZE } from '@goodboy/ui';
import { PANE_RHYTHM } from '@goodboy/ui';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { SECTION_ICONS } from '../../../../shared/components/section-icons';
import { classifyAgent } from '../../../session/agent-kind';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { ConceptTile } from '../../../../shared/components/ConceptTile';
import { AgentFocusEmpty } from './AgentFocusEmpty';
import { dispatchWindowEvent } from '../../../../shared/lib/dispatchWindowEvent';

type NoAgentScenario = 'fresh' | 'workflow_no_agent' | 'pick_agent';

type EmptyCopy = {
  eyebrow: string;
  title: string;
  body: string;
  hints: ReadonlyArray<ReactNode>;
};

type Props = {
  readonly sessionId: SessionId;
  readonly selectedAgentId: AgentId | null;
  readonly phaseRuns: ReadonlyArray<Agent>;
  readonly hasWorkflow: boolean;
};

type CopyParams = {
  readonly scenario: NoAgentScenario;
  readonly agentCount: number;
};

const copyFor = ({ scenario, agentCount }: CopyParams): EmptyCopy => {
  switch (scenario) {
    case 'pick_agent':
      return {
        eyebrow: `${agentCount === 1 ? 'agent' : 'agents'} in session`,
        title: 'Pick an agent',
        body: 'Agents share the session context. Pick one or start another.',
        hints: [
          <span key="select">select to open its transcript</span>,
          <span key="spawn">context travels to new agents</span>,
        ],
      };
    case 'workflow_no_agent':
      return {
        eyebrow: 'workflow ready',
        title: 'Start the first step',
        body: 'Type the goal below before the first agent runs.',
        hints: [
          <span key="goal">goal in 1-2 lines</span>,
          <span key="brief">every new agent reads it</span>,
        ],
      };
    case 'fresh':
      return {
        eyebrow: 'fresh session',
        title: 'Populate the context',
        body: 'What you type becomes the goal every new agent starts from.',
        hints: [
          <span key="what">what to build</span>,
          <span key="limits">constraints and non-goals</span>,
          <span key="first">the first agent</span>,
        ],
      };
    default: {
      const exhaustive: never = scenario;
      throw new Error(`unknown empty scenario: ${String(exhaustive)}`);
    }
  }
};

export const ChatEmptyState = ({ sessionId, selectedAgentId, phaseRuns, hasWorkflow }: Props) => {
  const kindOverride = useAppStore((s) =>
    selectedAgentId == null ? null : (s.agentKindOverride[selectedAgentId] ?? null),
  );
  const selectedAgent = useMemo(
    () => (selectedAgentId ? (phaseRuns.find((r) => r.id === selectedAgentId) ?? null) : null),
    [selectedAgentId, phaseRuns],
  );
  const selectedKind = useMemo(() => {
    if (!selectedAgent) {
      return null;
    }
    return classifyAgent({
      agent: selectedAgent,
      override: kindOverride,
    });
  }, [selectedAgent, kindOverride]);
  const openWorkflowBuilder = useCallback(() => {
    dispatchWindowEvent({ name: 'goodboy:open-start-run', detail: { sessionId } });
  }, [sessionId]);

  if (selectedAgent && selectedKind) {
    return <AgentFocusEmpty kind={selectedKind} />;
  }

  const scenario: NoAgentScenario =
    phaseRuns.length > 0 ? 'pick_agent' : hasWorkflow ? 'workflow_no_agent' : 'fresh';
  const copy = copyFor({ scenario, agentCount: phaseRuns.length });
  const showWorkflowCta = scenario === 'fresh' || scenario === 'workflow_no_agent';

  return (
    <div className="flex w-full justify-center">
      <div
        className={cn(
          'flex w-full flex-col items-center justify-center gap-4 px-6 py-16 text-center',
          PANE_RHYTHM.hero,
        )}
      >
        <div className="flex items-center justify-center">
          {scenario === 'pick_agent' ? (
            <span className="text-display tabular-nums text-foreground">{phaseRuns.length}</span>
          ) : (
            <ConceptTile icon={CONCEPT_ICONS.chat} tone={CONCEPT_TONE.chat} />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Eyebrow label={copy.eyebrow} muted />
          <h2 className="text-title text-foreground">{copy.title}</h2>
          <p className="text-prose text-muted-foreground">{copy.body}</p>
        </div>
        <ul className="flex flex-wrap items-center justify-center gap-1 text-meta text-faint-foreground">
          {copy.hints.map((hint, i) => (
            <li
              key={i}
              className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-background px-2 py-0.5 text-chip"
            >
              {hint}
            </li>
          ))}
        </ul>
        {showWorkflowCta ? (
          <Button variant="secondary" size="sm" onClick={openWorkflowBuilder}>
            <SECTION_ICONS.workflows size={ICON_SIZE.row} aria-hidden />
            Set up a workflow
          </Button>
        ) : null}
      </div>
    </div>
  );
};
