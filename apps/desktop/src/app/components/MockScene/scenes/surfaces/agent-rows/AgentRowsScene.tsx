import { useEffect, useState } from 'react';
import { AgentDetailPane } from '../../../../../../features/session/components/AgentDetailPane';
import { useAppStore } from '../../../../../../store';
import { seedActivityRunScene } from '../../activityRunSeed';
import { AUTO_ROOT_ID, AUTO_SESSION } from '../../u24/autoSceneSeed';
import { agentRowsSeedOf } from './agentRowsSeed';
import { AGENT_ROWS_STAGES, type AgentRowsStage } from './agentRowsStages';

type Props = {
  readonly stage: AgentRowsStage;
  readonly isNarrow?: boolean;
};

export const AgentRowsScene = ({ stage, isNarrow = false }: Props) => {
  const [seed] = useState(() => agentRowsSeedOf(AGENT_ROWS_STAGES[stage]));
  const [isReady, setIsReady] = useState(false);
  const lead = seed.agents.find((agent) => agent.id === AUTO_ROOT_ID) ?? null;

  useEffect(() => {
    seedActivityRunScene();
    useAppStore.setState({
      sessionPhaseRuns: { [AUTO_SESSION.id]: seed.agents },
      agentKindOverride: { [AUTO_ROOT_ID]: 'auto' },
      agentProviderOverride: { [AUTO_ROOT_ID]: 'anthropic' },
      agentModelOverride: { [AUTO_ROOT_ID]: 'opus-5.5' },
      autoTreeViews: { [AUTO_SESSION.id]: [seed.view] },
      loadAutoTrees: async () => undefined,
      selectedAgentId: { [AUTO_SESSION.id]: AUTO_ROOT_ID },
      agentTurnState: seed.turns,
      transcripts: seed.transcripts,
      loadAgentTranscript: async () => undefined,
      sessionTurnSpans: { [AUTO_SESSION.id]: seed.spans },
      loadSessionTurnSpans: async () => undefined,
      loadWorkspaceDurationHistory: async () => undefined,
      sessionPlans: { [AUTO_SESSION.id]: [] },
      sessionArtifacts: { [AUTO_SESSION.id]: [] },
      sessionOpenQuestions: { [AUTO_SESSION.id]: [] },
      sessionAnsweredQuestions: { [AUTO_SESSION.id]: [] },
      sessionEvents: { [AUTO_SESSION.id]: [] },
      drawer: null,
    });
    setIsReady(true);
  }, [seed]);

  if (!isReady || lead === null) {
    return null;
  }
  return (
    <div className="flex h-screen justify-center bg-background text-foreground">
      <div className={isNarrow ? 'flex w-90 min-w-0 flex-col' : 'flex w-full min-w-0 flex-col'}>
        <AgentDetailPane
          session={AUTO_SESSION}
          agent={lead}
          isChatActive
          onBack={() => undefined}
        />
      </div>
    </div>
  );
};
