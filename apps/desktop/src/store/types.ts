import type { UndoState } from './slices/undo/state';
import type { ArtifactsState } from './slices/artifacts/state';
import type { ArtifactCommentsState } from './slices/artifact-comments/state';
import type { ResolveState } from './slices/resolve/state';
import type { ReviewNavigationState } from './slices/review-navigation/state';
import type { BootstrapState } from './slices/bootstrap/state';
import type { FolderPurposeState } from './slices/folder-purpose/state';
import type { ReviewBulkState } from './slices/review-bulk/state';
import type { ReviewLaunchState } from './slices/review-launch/state';
import type { CommentRunStartState } from './slices/comment-run-start/state';
import type { OutputHandoffsState } from './slices/output-handoffs/state';
import type { ReviewSelectionState } from './slices/review-selection/state';
import type { ReviewSourceState } from './slices/review-source/state';
import type { MountCleanupState } from './slices/mount-cleanup/state';
import type { HistoryState } from './slices/history/state';
import type { ScribeState } from './slices/scribe/state';
import type { PrSeriesState } from './slices/pr-series/state';
import type { PrWritesState } from './slices/pr-writes/state';
import type { ActionRunsState } from './slices/action-runs/state';
import type { PullRequestViewState } from './slices/pull-request-view/state';
import type { SessionSyncState } from './slices/session-sync/state';
import type { IssueBriefsState } from './slices/issue-briefs/state';
import type { DurationEstimatesState } from './slices/durationEstimates/state';
import type { LimitStopsState } from './slices/limitStops/state';
import type { ProviderLimitsState } from './slices/providerLimits/state';
import type { ProjectRelocationState } from './slices/project-relocation/state';
import type { BackupState } from './slices/backup/state';
import type { SentryLinksState } from './slices/sentryLinks/state';
import type {
  IsoDateTime,
  LinkedIssue,
  MountId,
  MountPullRequestLink,
  PrDetail,
  ProjectId,
  PullRequestState,
} from '@goodboy/types';
import type { SlackThreadsSliceState } from './slices/slack-threads/state';
import type { TeamState } from './slices/team/state';
import type { BudgetSliceState } from './slices/budget/state';
import type { BrowserState } from './slices/browser/state';
import type { BrowserHostState } from './slices/browser-host/state';
import type { BrowserVisitsState } from './slices/browser-visits/state';
import type { CalendarState } from './slices/calendar/state';
import type { MailState } from './slices/mail/state';
import type { MeetingsState } from './slices/meetings/state';
import type { CaptureState } from './slices/capture/state';
import type { NotesState } from './slices/notes/state';
import type { MonitoringSliceState } from './slices/monitoring/state';
import type { BugReportDraftState } from './slices/bugReportDraft/state';
import type { HelpState } from './slices/help/state';
import type { VoiceState } from './slices/voice/state';
import type { VoiceWordsState } from './slices/voice-words/state';
import type { SessionDraftState } from './slices/sessionDraft/state';
import type { HomeState } from './slices/home/state';
import type { ContextDrawerSliceState } from './slices/contextDrawer/state';
import type { DecisionsSliceState } from './slices/decisions/state';
import type { DrawerSliceState } from './slices/drawer/state';
import type { DockScopeState } from './slices/drawer/dockScopeState';
import type { NavigationSliceState } from './slices/navigation/state';
import type { ChangelogState } from './slices/changelog/state';
import type { ReviewDraftsState } from './slices/review-drafts/state';
import type { UpdaterState } from './slices/updater/state';
import type { SessionFiltersState } from './slices/sessionFilters/state';
import type { WorkspacesState } from './slices/workspaces/state';
import type { ProjectsState } from './slices/projects/state';
import type { SessionsState } from './slices/sessions/state';
import type { SessionEventsState } from './slices/session-events/state';
import type { WorkEventsState } from './slices/work-events/state';
import type { ContextItemsState } from './slices/contextItems/state';
import type { DormantSpendState } from './slices/dormant-spend/state';
import type { CompanionLinkState } from './slices/companion-link/state';
import type { HostReachabilityState } from './slices/host-reachability/state';
import type { ChecksLogState } from './slices/checks-log/state';
import type { TurnFilesState } from './slices/turn-files/state';
import type { PresenceState } from './slices/presence/state';
import type { SettingsState } from './slices/settings/state';
import type { ProvidersState } from './slices/providers/state';
import type { CredentialsState } from './slices/credentials/state';
import type { CustomProvidersState } from './slices/customProviders/state';
import type { AcpAgentsState } from './slices/acpAgents/state';
import type { IntegrationsState } from './slices/integrations/state';
import type { BootState } from './slices/boot/state';
import type { TranscriptsState } from './slices/transcripts/state';
import type { WorktreesState } from './slices/worktrees/state';
import type { ProjectMountsState } from './slices/project-mounts/state';
import type { OverridesState } from './slices/overrides/state';
import type { SidebarState } from './slices/sidebar/state';
import type { SettingsLastPageState } from './slices/settings-last-page/state';
import type { MonitoringViewState } from './slices/monitoring-view/state';
import type { LocalChecksState } from './slices/local-checks/state';
import type { ChatLastOpenState } from './slices/chat-last-open/state';
import type { SessionGroupingState } from './slices/session-grouping/state';
import type { NextViewState } from './slices/next-view/state';
import type { TrackerMovesState } from './slices/tracker-moves/state';
import type { CheckFixCommitsState } from './slices/check-fix-commits/state';
import type { WorkflowsState } from './slices/workflows/state';
import type { AgentsState } from './slices/agents/state';
import type { AgentQueueState } from './slices/agentQueue/state';
import type { SlotsState } from './slices/slots/state';
import type { SummariesState } from './slices/summaries/state';
import type { PlansState } from './slices/plans/state';
import type { InboxIndexState } from './slices/inbox-index/state';
import type { OpenQuestionsState } from './slices/open-questions/state';
import type { NudgesState } from './slices/nudges/state';
import type { SlackDraftsState } from './slices/slack-drafts/state';
import type { StartHintsState } from './slices/startHints/state';
import type { RebaseAllState } from './slices/rebaseAll/state';
import type { ArtifactDraftsState } from './slices/artifactDrafts/state';
import type { WorkflowStudioState } from './slices/workflowStudio/types';
import type { AttachmentsState } from './slices/attachments/state';
import type { FigmaReadsState } from './slices/figma-reads/state';
import type { CleanupState } from './slices/cleanup/state';
import type { StorageState } from './slices/storage/state';
import type { ScriptsSliceState } from './slices/scripts/state';
import type { TurnSliceState } from './slices/turn/state';
import type { GithubState } from './slices/github/state';
import type { MountRequestSliceState } from './slices/mount-request/state';
import type { NotificationsState } from './slices/notifications/state';
import type { TaskArrivalsState } from './slices/taskArrivals/state';
import type { DiffCommentsState } from './slices/diff-comments/state';
import type { FileVersionsState } from './slices/file-versions/state';
import type { TerminalState } from './slices/terminal/state';
import type { EndedWorkState } from './slices/ended-work/state';
import type { SendToLeadState } from './slices/send-to-lead/state';
import type { ThreadReadsState } from './slices/thread-reads/state';
import type { SessionViewState } from './slices/session-view/state';
import type { SessionPinsState } from './slices/session-pins/state';
import type { ShellStageState } from './slices/shellStage/state';
import type { RepoDivergenceState } from './slices/repo-divergence/state';
import type { AutoViewState } from './slices/auto-view/state';

export type SessionGithubState = {
  readonly pr: PullRequestState | null;
  readonly linkedIssues: ReadonlyArray<LinkedIssue>;
  readonly fetchedAt: IsoDateTime | null;
  readonly failedAt: IsoDateTime | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly detail: PrDetail | null;
  readonly detailFetchedAt: IsoDateTime | null;
  readonly detailLoading: boolean;
  readonly detailError: string | null;
};

export type MountGithubState = SessionGithubState & {
  readonly mountId: MountId;
  readonly projectId: ProjectId;
  readonly revision: number;
  readonly repository: string | null;
  readonly host: string | null;
  readonly branch: string;
  readonly prs: ReadonlyArray<PullRequestState>;
  readonly links: ReadonlyArray<MountPullRequestLink>;
};

type AppSliceState = ArtifactsState &
  ArtifactCommentsState &
  BootstrapState &
  FolderPurposeState &
  BudgetSliceState &
  BrowserState &
  BrowserHostState &
  BrowserVisitsState &
  CalendarState &
  MailState &
  MeetingsState &
  CaptureState &
  NotesState &
  MonitoringSliceState &
  ResolveState &
  ReviewNavigationState &
  ReviewBulkState &
  ReviewLaunchState &
  CommentRunStartState &
  OutputHandoffsState &
  ReviewSelectionState &
  ReviewSourceState &
  PrWritesState &
  ActionRunsState &
  PullRequestViewState &
  SessionSyncState &
  IssueBriefsState &
  DurationEstimatesState &
  ProviderLimitsState &
  LimitStopsState &
  ProjectRelocationState &
  BackupState &
  SentryLinksState &
  UpdaterState &
  ChangelogState &
  SlackThreadsSliceState &
  TeamState &
  BugReportDraftState &
  HelpState &
  VoiceState &
  VoiceWordsState &
  SessionDraftState &
  HomeState &
  ContextDrawerSliceState &
  DecisionsSliceState &
  DrawerSliceState &
  DockScopeState &
  NavigationSliceState &
  SessionFiltersState &
  WorkspacesState &
  ProjectsState &
  SessionsState &
  SessionEventsState &
  WorkEventsState &
  ContextItemsState &
  DormantSpendState &
  PresenceState &
  CompanionLinkState &
  HostReachabilityState &
  ChecksLogState &
  TurnFilesState &
  SettingsState &
  ProvidersState &
  CredentialsState &
  CustomProvidersState &
  AcpAgentsState &
  IntegrationsState &
  BootState &
  TranscriptsState &
  WorktreesState &
  ProjectMountsState &
  MountCleanupState &
  HistoryState &
  ScribeState &
  PrSeriesState &
  OverridesState &
  SidebarState &
  SettingsLastPageState &
  MonitoringViewState &
  LocalChecksState &
  ChatLastOpenState &
  SessionGroupingState &
  NextViewState &
  TrackerMovesState &
  CheckFixCommitsState &
  TurnSliceState &
  WorkflowsState &
  AgentsState &
  AgentQueueState &
  SlotsState &
  SummariesState &
  PlansState &
  InboxIndexState &
  OpenQuestionsState &
  NudgesState &
  SlackDraftsState &
  StartHintsState &
  RebaseAllState &
  ArtifactDraftsState &
  WorkflowStudioState &
  AttachmentsState &
  FigmaReadsState &
  StorageState &
  CleanupState &
  ScriptsSliceState &
  GithubState &
  MountRequestSliceState &
  NotificationsState &
  TaskArrivalsState &
  DiffCommentsState &
  FileVersionsState &
  TerminalState &
  EndedWorkState &
  SendToLeadState &
  ThreadReadsState &
  SessionViewState &
  SessionPinsState &
  ShellStageState &
  RepoDivergenceState &
  AutoViewState;

export type AppState = UndoState & ReviewDraftsState & AppSliceState;
