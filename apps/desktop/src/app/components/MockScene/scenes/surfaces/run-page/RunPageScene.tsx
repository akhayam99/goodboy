import { useEffect, useState } from 'react';
import { SessionWorkspace } from '../../../../../../features/session/components/SessionWorkspace';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../../store';
import type { AppState } from '../../../../../../store/types';
import { autoChildRoutingOf } from '../../../../../../features/auto/autoChildRoutingOf';
import { agentPlace } from '../../../../../../store/slices/navigation/place';
import type { Place } from '../../../../../../store/slices/navigation/types';
import type { AgentId, MeasuredTurnSpan, OpenQuestion } from '@goodboy/types';
import { seedActivityRunScene } from '../../activityRunSeed';
import { leadNextStepView } from './leadNextStepView';
import { ShellFrame, seedShellChrome } from '../../shellChrome';
import { runPageChildEventsOf } from './runPageChildEventsOf';
import {
  AUTO_PLAN,
  AUTO_PLAN_STORED,
  AUTO_ROOT_ID,
  AUTO_SESSION,
  autoSceneOf,
  type AutoSceneData,
  type AutoSceneState,
} from '../../u24/autoSceneSeed';

type ExtendParams = {
  readonly scene: AutoSceneData;
};

type Props = {
  readonly state: AutoSceneState;
  readonly theme: 'dark' | 'light';
  readonly isLead?: boolean;
  readonly extend?: (params: ExtendParams) => AutoSceneData;
  readonly shownAgentId?: AgentId;
  readonly runView?: { readonly openKey: string | null };
  readonly openQuestions?: ReadonlyArray<OpenQuestion>;
  readonly turnSpans?: ReadonlyArray<MeasuredTurnSpan>;
  readonly paneWidth?: number;
  readonly patch?: Partial<AppState>;
  readonly place?: Place;
};

const NO_SPANS: ReadonlyArray<MeasuredTurnSpan> = [];

const NO_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

const keepScene = ({ scene }: ExtendParams): AutoSceneData => scene;

export const RunPageScene = ({
  state,
  theme,
  isLead = false,
  extend = keepScene,
  shownAgentId = AUTO_ROOT_ID,
  runView,
  openQuestions = NO_QUESTIONS,
  turnSpans = NO_SPANS,
  paneWidth,
  patch,
  place,
}: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    applyDocumentTheme({ theme });
    seedActivityRunScene();
    seedShellChrome({
      session: AUTO_SESSION,
      siblings: [],
      branches: {},
      telemetryAt: AUTO_SESSION.updatedAt,
      lens: null,
    });
    const seeded = extend({ scene: autoSceneOf({ state }) });
    const scene = isLead ? { ...seeded, view: leadNextStepView({ view: seeded.view }) } : seeded;
    const agents = scene.agents.map((agent) => {
      const delegation = [...scene.view.delegations]
        .reverse()
        .find((candidate) => candidate.childAgentId === agent.id);
      return delegation === undefined ? agent : { ...agent, ...autoChildRoutingOf({ delegation }) };
    });
    useAppStore.setState({
      sessionPhaseRuns: { [AUTO_SESSION.id]: agents },
      agentKindOverride: { [AUTO_ROOT_ID]: 'auto' },
      agentProviderOverride: { [AUTO_ROOT_ID]: 'anthropic' },
      agentModelOverride: { [AUTO_ROOT_ID]: 'opus-5.5' },
      agentEffortOverride: { [AUTO_ROOT_ID]: 'medium' },
      autoTreeViews: { [AUTO_SESSION.id]: [scene.view] },
      loadAutoTrees: async () => undefined,
      selectedAgentId: { [AUTO_SESSION.id]: shownAgentId },
      agentTurnState: { [AUTO_ROOT_ID]: scene.rootTurn },
      agentQueue: { [AUTO_ROOT_ID]: [] },
      transcripts:
        shownAgentId === AUTO_ROOT_ID
          ? { [AUTO_ROOT_ID]: scene.events }
          : {
              [AUTO_ROOT_ID]: scene.events,
              [shownAgentId]: runPageChildEventsOf({ agentId: shownAgentId }),
            },
      loadAgentTranscript: async () => undefined,
      sessionPlans: { [AUTO_SESSION.id]: scene.hasPlanArtifact ? [AUTO_PLAN] : [] },
      sessionArtifacts: { [AUTO_SESSION.id]: scene.hasPlanArtifact ? [AUTO_PLAN_STORED] : [] },
      sessionOpenQuestions: { [AUTO_SESSION.id]: openQuestions },
      sessionAnsweredQuestions: { [AUTO_SESSION.id]: [] },
      sessionEvents: { [AUTO_SESSION.id]: [] },
      sessionTurnSpans: { [AUTO_SESSION.id]: turnSpans },
      drawer: null,
      navigate: useAppStore.getInitialState().navigate,
      ...patch,
    });
    useAppStore.getInitialState().navigate({
      to: place ?? agentPlace({ sessionId: AUTO_SESSION.id, agentId: shownAgentId }),
      mode: 'replace',
    });
    if (runView !== undefined) {
      useAppStore.getState().amendFocus({
        patch: { runView: { agentId: shownAgentId, openKey: runView.openKey } },
      });
    }
    setIsReady(true);
  }, [state, theme, isLead, extend, shownAgentId, runView, openQuestions, turnSpans, patch, place]);

  if (!isReady) {
    return null;
  }
  return (
    <ShellFrame
      session={AUTO_SESSION}
      {...(paneWidth !== undefined && { paneWidth })}
      main={
        <div className="relative h-full w-full">
          <SessionWorkspace session={AUTO_SESSION} />
        </div>
      }
    />
  );
};
