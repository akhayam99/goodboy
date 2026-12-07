import type {
  ProjectId,
  RunRouteCloseness,
  SessionId,
  WorkflowAutonomy,
  WorkflowId,
  WorkspaceId,
} from '@goodboy/types';
import type { IssueCandidate } from '../../../features/integrations/fetchIssueCandidates';
import type { AgentKindRouting } from '../../../features/session/agent-kind';

export type StartKind = 'workflow' | 'auto';

export type StartShape = 'orchestrated' | 'preset' | 'autoAgent';

export type DraftBranchChoice = Readonly<{
  projectId: ProjectId;
  goal: string;
  pick:
    | { kind: 'branch'; branch: string }
    | { kind: 'worktree'; branch: string; worktreePath: string }
    | { kind: 'new-branch' };
}>;

export type SessionDraft = {
  readonly startKind: StartKind | null;
  readonly startShape: StartShape | null;
  readonly hasChosenStart: boolean;
  readonly presetCloseness: RunRouteCloseness;
  readonly autonomy: WorkflowAutonomy;
  readonly guidance: string | null;
  readonly pickedIssues: ReadonlyArray<IssueCandidate>;
  readonly workflowGoal: string;
  readonly workflowId: WorkflowId | null;
  readonly agentPrompt: string;
  readonly projectIds: ReadonlyArray<ProjectId>;
  readonly autoGoal: string;
  readonly autoRouting: AgentKindRouting | null;
  readonly isStarting: boolean;
  readonly startError: string | null;
  readonly branchChoice: DraftBranchChoice | null;
};

export const EMPTY_SESSION_DRAFT: SessionDraft = {
  startKind: null,
  startShape: null,
  hasChosenStart: false,
  presetCloseness: 'adapt',
  autonomy: 1,
  guidance: null,
  pickedIssues: [],
  workflowGoal: '',
  workflowId: null,
  agentPrompt: '',
  projectIds: [],
  autoGoal: '',
  autoRouting: null,
  isStarting: false,
  startError: null,
  branchChoice: null,
};

export type SessionDraftState = {
  readonly sessionDrafts: Readonly<Record<WorkspaceId, SessionDraft>>;
  readonly openSessionDraftWorkspaceId: WorkspaceId | null;
  readonly goodboyNamedSessionId: SessionId | null;
};

export const sessionDraftInitialState: SessionDraftState = {
  sessionDrafts: {},
  openSessionDraftWorkspaceId: null,
  goodboyNamedSessionId: null,
};
