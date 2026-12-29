import type {
  ProjectId,
  RunRouteCloseness,
  SessionId,
  WorkflowId,
  WorkspaceId,
} from '@goodboy/types';
import type { IssueCandidate } from '../../../features/integrations/fetchIssueCandidates';
import type { OutsideText } from '../../runtime/outsideText/types';
import type { AgentKindRouting } from '../../../features/session/agent-kind';

export type StartKind = 'workflow' | 'auto';

export type StartShape = 'preset' | 'autoAgent';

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
  readonly guidance: string | null;
  readonly pickedIssues: ReadonlyArray<IssueCandidate>;
  readonly workflowGoal: string;
  readonly heldGoal: string;
  readonly outsideTexts: ReadonlyArray<OutsideText>;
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
  guidance: null,
  pickedIssues: [],
  workflowGoal: '',
  heldGoal: '',
  outsideTexts: [],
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
  readonly sessionStartDrafts: Readonly<Record<SessionId, string>>;
};

export const sessionDraftInitialState: SessionDraftState = {
  sessionDrafts: {},
  openSessionDraftWorkspaceId: null,
  goodboyNamedSessionId: null,
  sessionStartDrafts: {},
};
