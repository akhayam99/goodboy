import type {
  ArtifactComment,
  OpenQuestion,
  PlanWithCount,
  Session,
  SessionArtifact,
  SessionId,
} from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isPlanHeldByAuto } from '../../auto/isPlanHeldByAuto';
import { plannerQuestionsOf } from '../../plans/plannerQuestions';
import { NOT_REVISING, planRevisingOf, type PlanRevising } from '../../plans/planRevising';

export type ArtifactPlanFacts = Readonly<{
  planRevising: PlanRevising;
  planDrafts: ReadonlyArray<ArtifactComment>;
  plannerQuestionCount: number;
  isPlanHeldByAuto: boolean;
}>;

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly session: Session | null;
  readonly artifact: SessionArtifact | null;
  readonly artifactId: SessionArtifact['id'];
  readonly plan: PlanWithCount | null;
  readonly isPlan: boolean;
};

const NO_DRAFTS: ReadonlyArray<ArtifactComment> = [];

const NO_VIEWS: ReadonlyArray<AutoTreeView> = [];

const NO_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

export const artifactPlanFactsOf = ({
  state,
  sessionId,
  session,
  artifact,
  artifactId,
  plan,
  isPlan,
}: Params): ArtifactPlanFacts => {
  return {
    planRevising:
      artifact === null || artifact.kind !== 'plan'
        ? NOT_REVISING
        : planRevisingOf({ artifact, turn: state.agentTurnState[artifact.agentId] }),
    planDrafts: isPlan
      ? (state.artifactComments[sessionId] ?? NO_DRAFTS).filter(
          (comment) => comment.artifactId === artifactId && comment.status === 'draft',
        )
      : NO_DRAFTS,
    plannerQuestionCount:
      plan === null
        ? 0
        : plannerQuestionsOf({
            questions: state.sessionOpenQuestions[sessionId] ?? NO_QUESTIONS,
            plan,
          }).length,
    isPlanHeldByAuto: isPlanHeldByAuto({
      views: state.autoTreeViews[sessionId] ?? NO_VIEWS,
      planId: artifactId,
    }),
  };
};
