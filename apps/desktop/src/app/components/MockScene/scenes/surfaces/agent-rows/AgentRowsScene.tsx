import { useEffect, useState } from 'react';
import { AgentDetailPane } from '../../../../../../features/session/components/AgentDetailPane';
import { useAppStore } from '../../../../../../store';
import { seedActivityRunScene } from '../../activityRunSeed';
import { AUTO_ROOT_ID, AUTO_SESSION } from '../../u24/autoSceneSeed';
import { agentRowIdOf, agentRowsSeedOf } from './agentRowsSeed';
import { AGENT_ROWS_STAGES, type AgentRowsStage } from './agentRowsStages';

type Props = {
  readonly stage: AgentRowsStage;
  readonly isNarrow?: boolean;
  readonly shownKey?: string;
};

export const AgentRowsScene = ({ stage, isNarrow = false, shownKey }: Props) => {
  const [seed] = useState(() => agentRowsSeedOf(AGENT_ROWS_STAGES[stage]));
  const [isReady, setIsReady] = useState(false);
  const shownId = shownKey === undefined ? AUTO_ROOT_ID : agentRowIdOf({ key: shownKey });
  const shown = seed.agents.find((agent) => agent.id === shownId) ?? null;

  useEffect(() => {
    seedActivityRunScene();
    useAppStore.setState({
      sessionPhaseRuns: { [AUTO_SESSION.id]: seed.agents },
      agentKindOverride: { [AUTO_ROOT_ID]: 'auto' },
      agentProviderOverride: { [AUTO_ROOT_ID]: 'anthropic' },
      agentModelOverride: { [AUTO_ROOT_ID]: 'opus-5.5' },
      autoTreeViews: { [AUTO_SESSION.id]: [seed.view] },
      loadAutoTrees: async () => undefined,
      selectedAgentId: { [AUTO_SESSION.id]: shownId },
      agentTurnState: seed.turns,
      transcripts: seed.transcripts,
      loadAgentTranscript: async () => undefined,
      sessionTurnSpans: { [AUTO_SESSION.id]: seed.spans },
      loadSessionTurnSpans: async () => undefined,
      loadWorkspaceDurationHistory: async () => undefined,
      loadSessionOpenQuestions: async () => undefined,
      loadSessionAnsweredQuestions: async () => undefined,
      sessionPlans: { [AUTO_SESSION.id]: [] },
      sessionArtifacts: { [AUTO_SESSION.id]: [] },
      sessionOpenQuestions: { [AUTO_SESSION.id]: seed.questions },
      sessionAnsweredQuestions: { [AUTO_SESSION.id]: [] },
      sessionEvents: { [AUTO_SESSION.id]: [] },
      drawer: null,
    });
    setIsReady(true);
  }, [seed, shownId]);

  if (!isReady || shown === null) {
    return null;
  }
  return (
    <div className="flex h-screen justify-center bg-background text-foreground">
      <div className={isNarrow ? 'flex w-90 min-w-0 flex-col' : 'flex w-full min-w-0 flex-col'}>
        <AgentDetailPane
          session={AUTO_SESSION}
          agent={shown}
          isChatActive
          onBack={() => undefined}
        />
      </div>
    </div>
  );
};
