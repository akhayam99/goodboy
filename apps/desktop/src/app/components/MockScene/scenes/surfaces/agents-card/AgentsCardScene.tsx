import { useEffect, useState } from 'react';
import { AgentDetailPane } from '../../../../../../features/session/components/AgentDetailPane';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../../store';
import { seedActivityRunScene } from '../../activityRunSeed';
import { AUTO_PLAN, AUTO_PLAN_STORED, AUTO_ROOT_ID, AUTO_SESSION } from '../../u24/autoSceneSeed';
import { agentsCardVariantOf } from './agentsCardVariantOf';
import type {
  AgentsCardCount,
  AgentsCardPhase,
  AgentsCardTheme,
  AgentsCardVariant,
} from './agentsCardTypes';

const FRAME_WIDTH = 1100;
const FRAME_HEIGHT = 720;

type Props = {
  readonly count: AgentsCardCount;
  readonly phase: AgentsCardPhase;
  readonly theme: AgentsCardTheme;
  readonly variant?: AgentsCardVariant;
  readonly width?: number;
  readonly height?: number;
};

export const AgentsCardScene = ({
  count,
  phase,
  theme,
  variant = 'card',
  width = FRAME_WIDTH,
  height = FRAME_HEIGHT,
}: Props) => {
  const [isReady, setIsReady] = useState(false);
  const scene = agentsCardVariantOf({ count, phase, variant });
  const agent = scene.agents.find((candidate) => candidate.id === AUTO_ROOT_ID) ?? null;

  useEffect(() => {
    applyDocumentTheme({ theme });
    const data = agentsCardVariantOf({ count, phase, variant });
    seedActivityRunScene();
    useAppStore.setState({
      sessionPhaseRuns: { [AUTO_SESSION.id]: data.agents },
      agentKindOverride: { [AUTO_ROOT_ID]: 'auto' },
      agentProviderOverride: { [AUTO_ROOT_ID]: 'anthropic' },
      agentModelOverride: { [AUTO_ROOT_ID]: 'opus-5.5' },
      agentEffortOverride: { [AUTO_ROOT_ID]: 'medium' },
      autoTreeViews: { [AUTO_SESSION.id]: [data.view] },
      loadAutoTrees: async () => undefined,
      selectedAgentId: { [AUTO_SESSION.id]: AUTO_ROOT_ID },
      agentTurnState: { [AUTO_ROOT_ID]: data.facts.rootTurn, ...data.facts.childTurns },
      transcripts: { [AUTO_ROOT_ID]: data.facts.events },
      loadAgentTranscript: async () => undefined,
      sessionTelemetry: { [AUTO_SESSION.id]: data.facts.telemetry },
      sessionTurnSpans: { [AUTO_SESSION.id]: data.facts.spans },
      workspaceDurationHistory: { [AUTO_SESSION.workspaceId]: data.facts.history },
      loadSessionTurnSpans: async () => undefined,
      loadWorkspaceDurationHistory: async () => undefined,
      sessionPlans: { [AUTO_SESSION.id]: [AUTO_PLAN] },
      sessionArtifacts: { [AUTO_SESSION.id]: [AUTO_PLAN_STORED] },
      sessionOpenQuestions: { [AUTO_SESSION.id]: [] },
      sessionAnsweredQuestions: { [AUTO_SESSION.id]: [] },
      sessionEvents: { [AUTO_SESSION.id]: [] },
      drawer: null,
    });
    setIsReady(true);
  }, [count, phase, theme, variant]);

  if (!isReady || agent === null) {
    return null;
  }
  return (
    <div data-shot className="[&_*]:!animate-none" style={{ width, height }}>
      <div className="flex h-full min-h-0 flex-col bg-background p-4 text-foreground">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-background ring-1 ring-border-soft">
          <AgentDetailPane
            session={AUTO_SESSION}
            agent={agent}
            isChatActive
            onBack={() => undefined}
          />
        </div>
      </div>
    </div>
  );
};
