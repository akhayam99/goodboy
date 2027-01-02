import type { KeyboardEvent, MouseEvent } from 'react';
import type { IconGlyph } from '@goodboy/ui/icons';
import type {
  AgentId,
  ArtifactId,
  MountId,
  OpenQuestionId,
  ProjectId,
  PullRequestHost,
  ReminderId,
  SessionExternalTaskProvider,
  SessionId,
  WorkspaceId,
  WorktreeStatus,
} from '@goodboy/types';
import type { ArtifactGeneration } from '../artifacts/artifactCollection';
import type { ArtifactPorts } from './artifactPorts';
import type { Place } from '../../store/slices/navigation/types';
import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import type { FactReads } from '../../shared/lib/factRead';
import type { OnlineCommit } from '../../store/runtime/worktreeStatuses/onlyOnline';
import type { RecordFacts } from './kinds/record';
import type { CommitFacts } from './kinds/commit';
import type { DiffFileFacts } from './kinds/diffFile';
import type { ExploreFileFacts } from './kinds/exploreFile';
import type { WorktreeFacts } from './kinds/worktree';
import type { ChatFacts } from './kinds/chat';
import type { ChatsFacts } from './kinds/chats';
import type { PortFacts } from './kinds/port';
import type { TerminalTabFacts } from './kinds/terminalTab';
import type { BrowserTabFacts } from './kinds/browserTab';
import type { NewFormFacts } from './kinds/newForm';
import type { TaskListFacts } from './kinds/taskList';
import type { MailFacts } from './kinds/mail';
import type { VoiceChatFacts } from './kinds/voiceChat';
import type { EventFacts } from './kinds/event';
import type { ModelFacts } from './kinds/model';
import type { WorkspacePageFacts } from './kinds/workspacePage';
import type { WorkflowFacts } from './kinds/workflow';
import type { WorkflowListFacts } from './kinds/workflowList';
import type { NotificationsFacts } from './kinds/notifications';
import type { NotificationFacts } from './kinds/notification';
import type { ProviderFacts } from './kinds/provider';
import type { IntegrationFacts } from './kinds/integration';
import type { WorkFolderFacts } from './kinds/workFolder';
import type { BranchFacts } from './kinds/branch';
import type { ContextSlotFacts } from './kinds/contextSlot';
import type { PlanCommentsFacts } from './kinds/planComments';
import type { ProjectAskFacts } from './kinds/projectAsk';
import type { CheckRunFacts } from './kinds/checkRun';
import type { FixRunFacts } from './kinds/fixRun';
import type { DecisionFacts } from './kinds/decision';
import type { ItemFacts } from './kinds/item';
import type { AppStore } from '../../store/store';
import type { ShowToast } from '../../shared/components/Toast';
import type { ShortcutId } from '../../shared/keyboard/registry';
import type { RemoteHostKind } from '../../shared/utils/remoteHost';
import type { AgentKind } from '../session/agent-kind';
import type { SessionSuggestion } from '../suggestions/types';

export const ACTION_GROUPS = ['next', 'open', 'act', 'copy', 'stop', 'danger'] as const;

export type ActionGroup = (typeof ACTION_GROUPS)[number];

const ACTION_SLOTS = [
  'primary',
  'secondary',
  'inline',
  'link',
  'nudge',
  'notice',
  'hover',
  'section',
  'chip',
  'empty',
  'menu',
] as const;

export type ActionSlot = (typeof ACTION_SLOTS)[number];

type ActionConfirmRole = 'primary' | 'alert' | 'danger';

export type ActionConfirmOption = {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly disabledReason: string | null;
};

type ActionConfirmChoice = {
  readonly label: string;
  readonly options: ReadonlyArray<ActionConfirmOption>;
  readonly defaultId: string;
};

export type ActionConfirm = {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly role: ActionConfirmRole;
  readonly notes?: ReadonlyArray<string>;
  readonly altActionId?: string;
  readonly altLabel?: string;
  readonly goes?: string;
  readonly stays?: string;
  readonly items?: ReadonlyArray<string>;
  readonly choice?: ActionConfirmChoice;
};

export type ActionChoice = {
  readonly id: string;
  readonly label: string;
  readonly isCurrent: boolean;
  readonly detail?: string;
  readonly keywords?: ReadonlyArray<string>;
};

export const ALL_CHOICES_ID = 'choice.all';

type ActionPreview = {
  readonly kind: 'role';
  readonly agentKind: AgentKind;
};

type ActionTrackParams = {
  readonly actionId: string;
  readonly task: () => Promise<void>;
};

export type ActionTrack = (params: ActionTrackParams) => Promise<void>;

export type ActionPreviewParams = {
  readonly preview: ActionPreview | null;
};

export type ActionHeldParams = {
  readonly actionId: string;
};

export type ActionMenuBehavior = {
  readonly onPreview?: (params: ActionPreviewParams) => void;
  readonly track?: ActionTrack;
  readonly isHeld?: (params: ActionHeldParams) => boolean;
};

export type ActionOrigin = 'menu' | 'overflow' | 'palette' | 'button';

export type ActionPlacement = 'everywhere' | 'palette';

export type ReadNeed = 'git' | 'host' | 'hostSettled' | 'record';

export type ActionViewing = {
  readonly kind: 'artifact' | 'agent';
  readonly id: string;
};

export type ActionEnv = {
  readonly getState: () => AppStore;
  readonly showToast: ShowToast;
  readonly copyText: (params: { readonly text: string }) => Promise<void>;
  readonly origin: ActionOrigin;
  readonly anchorKey: string | null;
  readonly viewing: ActionViewing | null;
  readonly isOutcomeShown?: boolean;
  readonly hasRunSurface?: () => boolean;
  readonly isRunClaimed?: boolean;
};

type FactsParams<F> = {
  readonly facts: F;
  readonly viewing?: ActionViewing | null;
};

type ActionRunParams<F> = {
  readonly facts: F;
  readonly env: ActionEnv;
  readonly choice: string | null;
};

export type ActionRunOutcome = 'done' | 'unchanged';

export type ActionDefinition<F> = {
  readonly id: string;
  readonly label: string | ((params: FactsParams<F>) => string);
  readonly isInputFirst?: boolean;
  readonly placement?: ActionPlacement | ((params: FactsParams<F>) => ActionPlacement);
  readonly shortLabel?: (params: FactsParams<F>) => string;
  readonly ariaLabel?: (params: FactsParams<F>) => string;
  readonly icon: IconGlyph;
  readonly iconOf?: (params: FactsParams<F>) => IconGlyph;
  readonly iconClassName?: string;
  readonly group: ActionGroup;
  readonly shortcut?: ShortcutId;
  readonly preview?: (params: FactsParams<F>) => ActionPreview | null;
  readonly description?: (params: FactsParams<F>) => string | null;
  readonly when: (params: FactsParams<F>) => boolean;
  readonly readNeeds?: ReadonlyArray<ReadNeed>;
  readonly readingSlot?: ActionSlot;
  readonly blockedReason?: (params: FactsParams<F>) => string | null;
  readonly confirm?: (params: FactsParams<F>) => ActionConfirm | null;
  readonly isUndoable?: boolean;
  readonly hasCustomConfirm?: boolean;
  readonly choices?: (params: FactsParams<F>) => ReadonlyArray<ActionChoice>;
  readonly slot?: (params: FactsParams<F>) => ActionSlot;
  readonly isSecondary?: (params: FactsParams<F>) => boolean;
  readonly pendingLabel?: (params: FactsParams<F>) => string;
  readonly doneLabel?: (params: FactsParams<F>) => string;
  readonly doneTo?: (params: FactsParams<F>) => Place;
  readonly isBusy?: (params: FactsParams<F>) => boolean;
  readonly run: (
    params: ActionRunParams<F>,
  ) => void | ActionRunOutcome | Promise<void | ActionRunOutcome>;
};

type FactsSourceParams<T> = {
  readonly state: AppStore;
  readonly target: T;
};

export type ObjectKindDefinition<T, F> = {
  readonly noun: string;
  readonly facts: (params: FactsSourceParams<T>) => F | null;
  readonly actions: ReadonlyArray<ActionDefinition<F>>;
  readonly adapted?: (params: FactsParams<F>) => ReadonlyArray<ActionDefinition<F>>;
  readonly readOf?: (params: FactsParams<F>) => FactReads;
};

export type ReadingAction = {
  readonly id: string;
  readonly placement: ActionPlacement;
  readonly group: ActionGroup;
  readonly slot: ActionSlot;
};

export type ResolvedAction = {
  readonly id: string;
  readonly label: string;
  readonly placement?: ActionPlacement;
  readonly shortLabel: string;
  readonly ariaLabel: string | null;
  readonly icon: IconGlyph;
  readonly iconClassName: string | null;
  readonly group: ActionGroup;
  readonly slot: ActionSlot;
  readonly isSecondary?: boolean;
  readonly pendingLabel: string | null;
  readonly doneLabel: string | null;
  readonly doneTo?: Place;
  readonly shortcut: ShortcutId | null;
  readonly preview: ActionPreview | null;
  readonly description: string | null;
  readonly blockedReason: string | null;
  readonly confirm: ActionConfirm | null;
  readonly isUndoable: boolean;
  readonly choices: ReadonlyArray<ActionChoice> | null;
  readonly isBusy: boolean;
};

export type SessionActionTarget = {
  readonly kind: 'session';
  readonly sessionId: SessionId;
};

export type SessionsActionTarget = {
  readonly kind: 'sessions';
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export type DoneLaneActionTarget = {
  readonly kind: 'doneLane';
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export type AgentActionTarget = {
  readonly kind: 'agent';
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export type QuestionActionTarget = {
  readonly kind: 'question';
  readonly sessionId: SessionId;
  readonly questionId: OpenQuestionId;
  readonly askerId: AgentId | null;
};

export type PlanPartActionTarget = {
  readonly kind: 'planPart';
  readonly sessionId: SessionId;
  readonly planId: ArtifactId;
  readonly index: number;
  readonly instructions: string;
  readonly agentId: AgentId | null;
};

type ArtifactActionSubject =
  | {
      readonly kind: 'stored';
      readonly artifactId: ArtifactId;
      readonly isPlanRunning: boolean;
    }
  | { readonly kind: 'generation'; readonly generation: ArtifactGeneration };

export type ArtifactActionTarget = {
  readonly kind: 'artifact';
  readonly sessionId: SessionId;
  readonly subject: ArtifactActionSubject;
  readonly ports?: ArtifactPorts;
};

export type RecordActionTarget = {
  readonly kind: 'record';
  readonly facts: RecordFacts;
};

export type PullRequestActionTarget = {
  readonly kind: 'pullRequest';
  readonly sessionId: SessionId;
  readonly mountId?: MountId | null;
  readonly prNumber: number | null;
  readonly host?: PullRequestHost;
  readonly unpushed?: number;
};

export type DiffActionTarget = {
  readonly kind: 'diff';
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly status: WorktreeStatus | null;
  readonly remoteKind: RemoteHostKind | null;
  readonly patch: string;
  readonly rebaseConflicts: number;
  readonly hasHostConflict?: boolean;
  readonly onlyOnline?: ReadonlyArray<OnlineCommit> | null;
};

export type CommitActionTarget = {
  readonly kind: 'commit';
  readonly facts: CommitFacts;
};

export type DiffFileActionTarget = {
  readonly kind: 'diffFile';
  readonly facts: DiffFileFacts;
};

export type ExploreFileActionTarget = {
  readonly kind: 'exploreFile';
  readonly sessionId: SessionId;
  readonly facts: ExploreFileFacts;
};

export type MountActionTarget = {
  readonly kind: 'mount';
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly status: WorktreeStatus | null;
  readonly remoteKind: RemoteHostKind | null;
};

export type ProjectActionTarget = {
  readonly kind: 'project';
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
};

export type WorktreeActionTarget = {
  readonly kind: 'worktree';
  readonly facts: WorktreeFacts;
};

export type MessageActionTarget = {
  readonly kind: 'message';
  readonly text: string;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export type ChatActionTarget = {
  readonly kind: 'chat';
  readonly facts: ChatFacts;
};

export type ChatsActionTarget = {
  readonly kind: 'chats';
  readonly facts: ChatsFacts;
};

export type PortActionTarget = {
  readonly kind: 'port';
  readonly facts: PortFacts;
};

export type TerminalTabActionTarget = {
  readonly kind: 'terminalTab';
  readonly facts: TerminalTabFacts;
};

export type BrowserTabActionTarget = {
  readonly kind: 'browserTab';
  readonly facts: BrowserTabFacts;
};

export type NewFormActionTarget = {
  readonly kind: 'newForm';
  readonly facts: NewFormFacts;
};

export type TaskListActionTarget = {
  readonly kind: 'taskList';
  readonly facts: TaskListFacts;
};

export type MailActionTarget = {
  readonly kind: 'mail';
  readonly facts: MailFacts;
};

export type VoiceChatActionTarget = {
  readonly kind: 'voice';
  readonly facts: VoiceChatFacts;
};

export type WorkflowListActionTarget = {
  readonly kind: 'workflowList';
  readonly facts: WorkflowListFacts;
};

export type NotificationsActionTarget = {
  readonly kind: 'notifications';
  readonly facts: NotificationsFacts;
};

export type NotificationActionTarget = {
  readonly kind: 'notification';
  readonly facts: NotificationFacts;
};

export type ProviderActionTarget = {
  readonly kind: 'provider';
  readonly facts: ProviderFacts;
};

export type IntegrationActionTarget = {
  readonly kind: 'integration';
  readonly facts: IntegrationFacts;
};

export type WorkFolderActionTarget = {
  readonly kind: 'workFolder';
  readonly facts: WorkFolderFacts;
};

export type BranchActionTarget = {
  readonly kind: 'branch';
  readonly facts: BranchFacts;
};

export type ContextSlotActionTarget = {
  readonly kind: 'contextSlot';
  readonly facts: ContextSlotFacts;
};

export type PlanCommentsActionTarget = {
  readonly kind: 'planComments';
  readonly facts: PlanCommentsFacts;
};

export type ProjectAskActionTarget = {
  readonly kind: 'projectAsk';
  readonly facts: ProjectAskFacts;
};

export type LinkActionTarget = {
  readonly kind: 'link';
  readonly href: string;
};

export type CheckRunActionTarget = {
  readonly kind: 'checkRun';
  readonly facts: CheckRunFacts;
};

export type FixRunActionTarget = {
  readonly kind: 'fixRun';
  readonly facts: FixRunFacts;
};

export type DecisionActionTarget = {
  readonly kind: 'decision';
  readonly facts: DecisionFacts;
};

export type ItemActionTarget = {
  readonly kind: 'item';
  readonly facts: ItemFacts;
};

export type ReviewActionTarget = {
  readonly kind: 'review';
  readonly sessionId: SessionId;
};

export type ReviewCommentActionTarget = {
  readonly kind: 'reviewComment';
  readonly sessionId: SessionId;
  readonly threadId: string;
};

export type WriteReviewActionTarget = {
  readonly kind: 'writeReview';
  readonly sessionId: SessionId;
  readonly draftId: string | null;
};

export type TaskActionTarget = {
  readonly kind: 'task';
  readonly sessionId: SessionId;
  readonly provider: SessionExternalTaskProvider;
  readonly externalId: string;
  readonly projectId: ProjectId | null;
  readonly branch: string | null;
};

export type FoldedVerb = {
  readonly id: string;
  readonly label: string;
  readonly description?: string | null;
  readonly run: () => void;
};

export type SuggestionActionTarget = {
  readonly kind: 'suggestion';
  readonly sessionId: SessionId;
  readonly suggestion: SessionSuggestion;
  readonly startsRole: AgentKind | null;
  readonly onNotNow?: () => void;
  readonly foldedVerbs?: ReadonlyArray<FoldedVerb>;
};

export type ReminderActionTarget = {
  readonly kind: 'reminder';
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
};

export type CaptureLineActionTarget = {
  readonly kind: 'captureLine';
  readonly workspaceId: WorkspaceId;
  readonly entryId: ReminderId;
};

export type MeetingMergeChoice = {
  readonly id: string;
  readonly label: string;
};

export type MeetingMergeParams = {
  readonly targetId: string;
};

export type EventActionTarget = {
  readonly kind: 'event';
  readonly facts: EventFacts;
};

export type WorkflowActionTarget = {
  readonly kind: 'workflow';
  readonly facts: WorkflowFacts;
};

export type WorkspacePageActionTarget = {
  readonly kind: 'workspacePage';
  readonly facts: WorkspacePageFacts;
};

export type StagePlaceActionTarget = {
  readonly kind: 'stagePlace';
  readonly placeId: StagePlaceId;
};

export type ModelActionTarget = {
  readonly kind: 'model';
  readonly facts: ModelFacts;
};

export type MeetingActionTarget = {
  readonly kind: 'meeting';
  readonly canCopy: boolean;
  readonly canDelete: boolean;
  readonly isTranscribing: boolean;
  readonly mergeChoices: ReadonlyArray<MeetingMergeChoice>;
  readonly markdownOf: () => string | Promise<string>;
  readonly onDelete: () => void;
  readonly onMerge: (params: MeetingMergeParams) => void;
};

export type TranscriptLineActionTarget = {
  readonly kind: 'transcriptLine';
  readonly isTranscribing: boolean;
  readonly isInRun: boolean;
  readonly onRemove: () => void;
  readonly onRemoveRun: () => void;
};

export type SavedCommandActionTarget = {
  readonly kind: 'savedCommand';
  readonly name: string;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
};

export type ReportActionTarget = {
  readonly kind: 'reportAction';
  readonly onAddTodo: () => void;
  readonly onStartSession: () => void;
};

export type ActionCardActionTarget = {
  readonly kind: 'actionCard';
  readonly sessionId: SessionId;
  readonly verbs: ReadonlyArray<FoldedVerb>;
};

export type ObjectTarget =
  | SessionActionTarget
  | SessionsActionTarget
  | DoneLaneActionTarget
  | AgentActionTarget
  | PlanPartActionTarget
  | QuestionActionTarget
  | ArtifactActionTarget
  | RecordActionTarget
  | PullRequestActionTarget
  | DiffActionTarget
  | CommitActionTarget
  | DiffFileActionTarget
  | ExploreFileActionTarget
  | MountActionTarget
  | ProjectActionTarget
  | WorktreeActionTarget
  | MessageActionTarget
  | ChatActionTarget
  | ChatsActionTarget
  | PortActionTarget
  | TerminalTabActionTarget
  | BrowserTabActionTarget
  | NewFormActionTarget
  | TaskListActionTarget
  | MailActionTarget
  | VoiceChatActionTarget
  | WorkflowListActionTarget
  | NotificationsActionTarget
  | NotificationActionTarget
  | ProviderActionTarget
  | IntegrationActionTarget
  | WorkFolderActionTarget
  | BranchActionTarget
  | PlanCommentsActionTarget
  | ContextSlotActionTarget
  | ProjectAskActionTarget
  | LinkActionTarget
  | CheckRunActionTarget
  | FixRunActionTarget
  | DecisionActionTarget
  | ItemActionTarget
  | ReviewActionTarget
  | ReviewCommentActionTarget
  | WriteReviewActionTarget
  | TaskActionTarget
  | SuggestionActionTarget
  | ActionCardActionTarget
  | ReminderActionTarget
  | CaptureLineActionTarget
  | MeetingActionTarget
  | EventActionTarget
  | WorkflowActionTarget
  | ModelActionTarget
  | WorkspacePageActionTarget
  | StagePlaceActionTarget
  | SavedCommandActionTarget
  | TranscriptLineActionTarget
  | ReportActionTarget;

export type ObjectMenuTrigger = {
  readonly onContextMenu: (event: MouseEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
};
