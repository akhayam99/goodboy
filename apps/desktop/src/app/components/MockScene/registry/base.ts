import { createElement, type ComponentType, type ReactElement } from 'react';
import { TaskLinksScene } from '../scenes/TaskLinksScene';
import { TaskLinksNoneScene } from '../scenes/TaskLinksNoneScene';
import { TaskLinksOpenScene } from '../scenes/TaskLinksOpenScene';
import { TaskLinksUndoScene } from '../scenes/TaskLinksUndoScene';
import { WorkspaceScene } from '../scenes/WorkspaceScene';
import { DemoPlayground } from '../demo/DemoPlayground';
import { WorkflowScene } from '../scenes/WorkflowScene';
import { ShellScene } from '../scenes/ShellScene';
import { ChatShellScene } from '../scenes/ChatShellScene';
import { ChatRoomScene } from '../scenes/ChatRoomScene';
import { SessionAskScene } from '../scenes/SessionAskScene';
import { InboxScene } from '../scenes/InboxScene';
import { InboxSourceScene } from '../scenes/InboxSourceScene';
import { ConversationScene } from '../scenes/ConversationScene';
import { MountsScene } from '../scenes/MountsScene';
import { OverviewFullScene } from '../scenes/OverviewFullScene';
import { OverviewManyScene } from '../scenes/OverviewManyScene';
import { OverviewBranchTasksScene } from '../scenes/OverviewBranchTasksScene';
import { OverviewUnassignedNotesScene } from '../scenes/OverviewUnassignedNotesScene';
import { LinkScopeScene } from '../scenes/LinkScopeScene';
import { OverviewRefreshingScene } from '../scenes/OverviewRefreshingScene';
import { MountMismatchScene } from '../scenes/MountMismatchScene';
import { ForeignBranchScene } from '../scenes/ForeignBranchScene';
import { ResolveScene } from '../scenes/ResolveScene';
import { ResolveLaunchScene } from '../scenes/ResolveLaunchScene';
import { ResolveSelectScene } from '../scenes/ResolveSelectScene';
import { ResolveBulkScene } from '../scenes/ResolveBulkScene';
import { BranchCommentsScene } from '../scenes/BranchCommentsScene';
import { BranchPrMediaScene } from '../scenes/BranchPrMediaScene';
import { BranchThreadsNewScene } from '../scenes/BranchThreadsNewScene';
import { BranchLaneScene } from '../scenes/BranchLaneScene';
import { BranchNarrowScene } from '../scenes/BranchNarrowScene';
import { BranchPushScene } from '../scenes/BranchPushScene';
import { BranchReplyOnlyScene } from '../scenes/BranchReplyOnlyScene';
import { ResolveDriftScene } from '../scenes/ResolveDriftScene';
import { ResolveGitlabScene } from '../scenes/ResolveGitlabScene';
import { ResolveBitbucketScene } from '../scenes/ResolveBitbucketScene';
import { ResolveItemScene } from '../scenes/ResolveItemScene';
import { ResolveFailedHistoryScene } from '../scenes/ResolveFailedHistoryScene';
import { ResolveFailedRunScene } from '../scenes/ResolveFailedRunScene';
import { ResolveRunAnsweredScene } from '../scenes/ResolveRunAnsweredScene';
import { ResolveRunQuestionScene } from '../scenes/ResolveRunQuestionScene';
import { ResolveRunWorkingScene } from '../scenes/ResolveRunWorkingScene';
import { FixRunQuestionScene } from '../scenes/FixRunQuestionScene';
import { FixRunMultiScene } from '../scenes/FixRunMultiScene';
import { FixRunMultiDoneScene } from '../scenes/FixRunMultiDoneScene';
import { SpaceDiffCommentScene } from '../scenes/SpaceDiffCommentScene';
import { SpaceDiffSplitScene } from '../scenes/SpaceDiffSplitScene';
import { BoardScene } from '../scenes/BoardScene';
import { BoardSelectedScene } from '../scenes/BoardSelectedScene';
import { BoardDeleteConfirmScene } from '../scenes/BoardDeleteConfirmScene';
import { TranscriptMountScene } from '../scenes/TranscriptMountScene';
import { BoardFactsScene } from '../scenes/BoardFactsScene';
import { BoardShellScene } from '../scenes/BoardShellScene';
import { LeadPermissionScene } from '../scenes/LeadPermissionScene';
import {
  MOCK_EDIT_INPUT,
  MOCK_LONG_INPUT,
  MOCK_MARKED_INPUT,
  MOCK_OUTSIDE_INPUT,
} from '../scenes/mockCommands';
import {
  ArtifactGeneratingScene,
  ArtifactReportScene,
  ArtifactWireframeHighScene,
  ArtifactWireframeLowScene,
} from '../scenes/ArtifactScenes';
import { ArtifactPlanCommentsScene } from '../scenes/ArtifactPlanCommentsScene';
import {
  ArtifactCreateReportScene,
  ArtifactCreateWireframeScene,
} from '../scenes/ArtifactCreationScenes';
import { ActivityTimelineScene } from '../scenes/ActivityScenes';
import { ActivityRunOverviewScene } from '../scenes/ActivityRunOverviewScene';
import { ActivityRunFinishedScene } from '../scenes/ActivityRunFinishedScene';
import { ActivityLogScene } from '../scenes/ActivityLogScene';
import { ActivityResolvesScene } from '../scenes/ActivityResolvesScene';
import { ActivityQuestionScene } from '../scenes/ActivityQuestionScene';
import { ActivityOneSignalScene } from '../scenes/ActivityOneSignalScene';
import { ActivityGroupsScene } from '../scenes/ActivityGroupsScene';
import { ContextDrawerScene } from '../scenes/ContextDrawerScene';
import { OpenQuestionsScene } from '../scenes/flow-audit/OpenQuestionsScene';
import { OpenQuestionProseScene } from '../scenes/flow-audit/OpenQuestionProseScene';
import { TranscriptScene } from '../scenes/flow-audit/TranscriptScene';
import { CommandPaletteScene } from '../scenes/flow-audit/CommandPaletteScene';
import { SearchScene } from '../scenes/search/SearchScene';
import {
  ResolveQueueShellScene,
  ResolvePublishBlockedScene,
  ArtifactsLensShellScene,
} from '../scenes/SurfaceAuditScenes';
import { CardRailsScene } from '../scenes/CardRailsScene';
import { ProvidersScene } from '../scenes/ProvidersScene';
import { ImpactScene } from '../scenes/ImpactScene';
import { ImpactDeletedScene } from '../scenes/ImpactDeletedScene';
import {
  ModelPickerCodexScene,
  ModelPickerCursorScene,
  ModelPickerScene,
  ModelPickerTriggersScene,
} from '../scenes/ModelPickerScenes';
import { ModelPickerClaudeScene } from '../scenes/ModelPickerClaudeScene';
import { ModelPickerAutoScene } from '../scenes/ModelPickerAutoScene';

import { FrameScene } from '../scenes/audit/FrameScene';
import { FirstRunScene } from '../scenes/audit/FirstRunScene';
import { FirstLapScene } from '../scenes/audit/FirstLapScene';
import { FirstLapOverviewScene } from '../scenes/audit/FirstLapOverviewScene';
import { FirstLapPublishScene } from '../scenes/audit/FirstLapPublishScene';
import { FirstLapMoveScene } from '../scenes/audit/FirstLapMoveScene';
import { FirstLapMovingScene } from '../scenes/audit/FirstLapMovingScene';
import { FirstLapReportScene } from '../scenes/audit/FirstLapReportScene';
import { BoardStatesScene } from '../scenes/audit/BoardStatesScene';
import { SessionStatesScene } from '../scenes/audit/SessionStatesScene';
import { SessionHoverScene } from '../scenes/sessions/SessionHoverScene';
import { SessionSwitcherScene } from '../scenes/sessions/SessionSwitcherScene';
import { SessionsMenuScene } from '../scenes/sessions/SessionsMenuScene';
import { FeaturesReviewPushConfirmScene } from '../scenes/features/ReviewPushConfirmScene';
import { FeaturesWriteReviewScene } from '../scenes/features/WriteReviewScene';
import { SessionStartScene } from '../scenes/audit/SessionStartScene';
import { WorkspaceStatesScene } from '../scenes/audit/WorkspaceStatesScene';
import { SettingsAppScene } from '../scenes/audit/SettingsAppScene';
import { SettingsThisMacScene } from '../scenes/audit/SettingsThisMacScene';
import { SettingsProvidersScene } from '../scenes/audit/SettingsProvidersScene';
import { SettingsToolsScene } from '../scenes/audit/SettingsToolsScene';
import { SettingsWorkspaceScene } from '../scenes/audit/SettingsWorkspaceScene';
import { OnboardingScene } from '../scenes/audit/OnboardingScene';
import { sceneParam } from '../scenes/audit/sceneParams';
import { ToastsScene } from '../scenes/audit/ToastsScene';
import { UpdateConfirmScene } from '../scenes/audit/UpdateConfirmScene';
import { UpdateWhatsNewScene } from '../scenes/audit/UpdateWhatsNewScene';
import { NotificationsScene } from '../scenes/audit/NotificationsScene';
import { ThemedScene } from '../scenes/u37/ThemedScene';
import { ChangelogScene } from '../scenes/audit/ChangelogScene';
import { GuideScene } from '../scenes/audit/GuideScene';
import { ArtifactStatesScene } from '../scenes/audit/ArtifactStatesScene';
import { InboxStatesScene } from '../scenes/audit/InboxStatesScene';
import { CompanionScene } from '../scenes/audit/CompanionScene';
import { ReviewModesScene } from '../scenes/audit/ReviewModesScene';
import { CodeLayersScene } from '../scenes/CodeLayersScene';
import { WorkflowStudioScene } from '../scenes/audit/WorkflowStudioScene';
import { RulesTeleportScene } from '../scenes/audit/RulesTeleportScene';
import { FormsAuditScene } from '../scenes/audit/FormsAuditScene';
import { ImpactScopesScene } from '../scenes/audit/ImpactScopesScene';
import { ActionIntentsScene } from '../scenes/ActionIntentsScene';
import { DesignScaleScene } from '../scenes/DesignScaleScene';
import { ActivityDecisionsDayScene } from '../scenes/activity/ActivityDecisionsDayScene';
import { ActivitySpineSessionScene } from '../scenes/activity/ActivitySpineSessionScene';
import { RunAgentsScene } from '../scenes/surfaces/run-agents/RunAgentsScene';
import { RunGraphScene } from '../scenes/surfaces/run-graph/RunGraphScene';
import { ListboxScene } from '../scenes/ListboxScene';
import { FeaturesImpactOverviewScene } from '../scenes/features/ImpactOverviewScene';
import { FeaturesNewerDataScene } from '../scenes/features/NewerDataScene';
import { RepoStatusScene } from '../scenes/features/RepoStatusScene';
import { PaletteQueryScene } from '../scenes/features/PaletteQueryScene';
import { PaletteStateScene } from '../scenes/features/PaletteStateScene';
import { FeaturesReportSheetScene } from '../scenes/features/ReportSheetScene';
import { FeaturesComposerFigmaChipScene } from '../scenes/features/ComposerFigmaChipScene';
import { FeaturesComposerFigmaErrorScene } from '../scenes/features/ComposerFigmaErrorScene';
import { FeaturesComposerFigmaFieldScene } from '../scenes/features/ComposerFigmaFieldScene';
import { FeaturesComposerMenuScene } from '../scenes/features/ComposerMenuScene';
import { FeaturesSlackPermissionsScene } from '../scenes/features/SlackPermissionsScene';
import { WorkspaceProjectsScene } from '../scenes/features/WorkspaceProjectsScene';
import { BrandKickoffScene } from '../scenes/brand/KickoffScene';
import { BrandLookupScene } from '../scenes/brand/LookupScene';
import { BrandSlackScene } from '../scenes/brand/SlackScene';
import { BrandContextScene } from '../scenes/brand/ContextScene';
import { BrandCompareScene } from '../scenes/brand/CompareScene';
import { BrandDiffScene } from '../scenes/brand/DiffScene';
import { BrandDiffLargeScene } from '../scenes/brand/DiffLargeScene';
import { BrandDiffEditsOnlyScene } from '../scenes/brand/DiffEditsOnlyScene';
import { BrandDiffEmptyScene } from '../scenes/brand/DiffEmptyScene';
import { BrandDiffManyFilesScene } from '../scenes/brand/DiffManyFilesScene';
import { DiffNotesScene } from '../scenes/brand/DiffNotesScene';
import { BrandDiffUnpushedScene } from '../scenes/brand/DiffUnpushedScene';
import { BrandHistoryScene } from '../scenes/brand/HistoryScene';
import { BrandHistoryPlanScene } from '../scenes/brand/HistoryPlanScene';
import { BrandHistoryResultScene } from '../scenes/brand/HistoryResultScene';
import { BrandHistorySquashScene } from '../scenes/brand/HistorySquashScene';
import { BrandHistoryStoppedScene } from '../scenes/brand/HistoryStoppedScene';
import { BrandHistoryTrialScene } from '../scenes/brand/HistoryTrialScene';
import { BrandLimitsScene } from '../scenes/brand/LimitsScene';
import { BrandCodexScene } from '../scenes/brand/CodexScene';
import { BrandStorageScene } from '../scenes/brand/StorageScene';
import { StoryBringScene } from '../scenes/story/StoryBringScene';
import { StoryRunScene } from '../scenes/story/StoryRunScene';
import { StoryReviewScene } from '../scenes/story/StoryReviewScene';
import { StoryStartScene } from '../scenes/story/StoryStartScene';
import { DemoStorageScene } from '../scenes/demo/DemoStorageScene';
import { BrandSecurityFindingsScene } from '../scenes/brand/SecurityFindingsScene';
import { BrandToolsScene } from '../scenes/brand/ToolsScene';
import { AgentBriefScene } from '../scenes/AgentBriefScene';
import { AgentBriefQuestionScene } from '../scenes/AgentBriefQuestionScene';
import { ScribeProposalCreatingScene } from '../scenes/ScribeProposalCreatingScene';
import { ScribeProposalFailedScene } from '../scenes/ScribeProposalFailedScene';
import { ScribeProposalTranscriptScene } from '../scenes/ScribeProposalTranscriptScene';
import { FixRunScene } from '../scenes/FixRunScene';
import { CrashReportScene } from '../scenes/audit/ReportScenes';
import { BrandTileScene } from '../scenes/onboarding/BrandTileScene';
import { WriterWaitScene } from '../scenes/nogit/WriterWaitScene';
import { NewFolderSessionScene } from '../scenes/nogit/NewFolderSessionScene';
import { NOGIT_CHANGES_SCENES } from '../scenes/nogit/changesScenes';
import { GitLaterScene, type GitLaterState } from '../scenes/nogit/GitLaterScene';
import { PickScene, type PickSceneState } from '../scenes/nogit/PickScene';
import { FoldersScene, type FoldersSceneState } from '../scenes/nogit/FoldersScene';
import { SplashScene } from '../scenes/onboarding/SplashScene';
import {
  NewWorkspaceScene,
  type NewWorkspaceSceneState,
} from '../scenes/onboarding/NewWorkspaceScene';
import { WizardStepScene, type WizardSceneState } from '../scenes/onboarding/WizardStepScene';
import { HomeScene, type HomeSceneState } from '../scenes/onboarding/HomeScene';

type SceneTheme = 'dark' | 'light';

const SCENE_THEMES: ReadonlyArray<SceneTheme> = ['dark', 'light'];

type ThemedProps = {
  readonly theme: SceneTheme;
};

type ThemedParams = {
  readonly id: string;
  readonly render: (props: ThemedProps) => ReactElement;
};

const themed = ({ id, render }: ThemedParams): ReadonlyArray<readonly [string, ComponentType]> =>
  SCENE_THEMES.map((theme) => [`${id}-${theme}`, () => render({ theme })] as const);

const NEW_WORKSPACE_STATES: ReadonlyArray<NewWorkspaceSceneState> = [
  'empty',
  'found',
  'repo',
  'many',
  'plain',
  'conflict',
  'denied',
  'scratch',
  'clone',
  'cloning',
  'clone-auth',
];

const WIZARD_STEP_STATES: ReadonlyArray<WizardSceneState> = [
  'agents-looking',
  'agents-several',
  'agents-none',
  'agents-install',
  'agents-signin',
  'agents-error',
  'code-found',
  'code-many',
  'code-nothing',
  'first-task',
  'first-explain',
  'first-gitlab',
];

const HOME_STATES: ReadonlyArray<HomeSceneState> = ['list', 'new', 'empty'];

const OnboardingHomeScene = () =>
  createElement(HomeScene, {
    state: HOME_STATES.find((state) => state === sceneParam({ key: 'state' })) ?? 'list',
    theme: sceneParam({ key: 'theme' }) === 'light' ? 'light' : 'dark',
  });

const ONBOARDING_SCENES: Readonly<Record<string, ComponentType>> = Object.fromEntries([
  ['onboarding', OnboardingScene],
  ['onboarding-home', OnboardingHomeScene],
  ...themed({
    id: 'onboarding-brand-tile',
    render: ({ theme }) => createElement(BrandTileScene, { theme }),
  }),
  ...themed({
    id: 'onboarding-splash',
    render: ({ theme }) => createElement(SplashScene, { theme }),
  }),
  ...NEW_WORKSPACE_STATES.flatMap((state) =>
    themed({
      id: `onboarding-new-workspace-${state}`,
      render: ({ theme }) => createElement(NewWorkspaceScene, { state, theme }),
    }),
  ),
  ...WIZARD_STEP_STATES.flatMap((state) =>
    themed({
      id: `onboarding-step-${state}`,
      render: ({ theme }) => createElement(WizardStepScene, { state, theme }),
    }),
  ),
  ...HOME_STATES.flatMap((state) =>
    themed({
      id: `onboarding-home-${state}`,
      render: ({ theme }) => createElement(HomeScene, { state, theme }),
    }),
  ),
]);

const GIT_LATER_STATES: ReadonlyArray<GitLaterState> = [
  'none',
  'review',
  'tracked',
  'local',
  'empty',
  'missing',
  'publish',
  'publish-secret',
  'publish-failed',
];

const PICK_STATES: ReadonlyArray<PickSceneState> = ['code', 'docs', 'inside', 'big'];

const FOLDERS_STATES: ReadonlyArray<FoldersSceneState> = ['home', 'settings'];

const NOGIT_SCENES: Readonly<Record<string, ComponentType>> = Object.fromEntries([
  ...themed({
    id: 'u26-nogit-writer-wait',
    render: ({ theme }) => createElement(WriterWaitScene, { theme }),
  }),
  ...GIT_LATER_STATES.flatMap((state) =>
    themed({
      id: `u26-nogit-git-later-${state}`,
      render: ({ theme }) => createElement(GitLaterScene, { state, theme }),
    }),
  ),
  ...themed({
    id: 'u26-nogit-new-session',
    render: ({ theme }) => createElement(NewFolderSessionScene, { theme }),
  }),
  ...PICK_STATES.flatMap((state) =>
    themed({
      id: `u26-nogit-pick-${state}`,
      render: ({ theme }) => createElement(PickScene, { state, theme }),
    }),
  ),
  ...FOLDERS_STATES.flatMap((state) =>
    themed({
      id: `u26-nogit-folders-${state}`,
      render: ({ theme }) => createElement(FoldersScene, { state, theme }),
    }),
  ),
]);

export const BASE_SCENES = {
  demo: DemoPlayground,
  workspace: WorkspaceScene,
  workflow: WorkflowScene,
  shell: ShellScene,
  'chat-shell': ChatShellScene,
  'chat-room': ChatRoomScene,
  inbox: InboxScene,
  'inbox-source': InboxSourceScene,
  conversation: ConversationScene,
  mounts: MountsScene,
  'overview-full': OverviewFullScene,
  'overview-projects-many': OverviewManyScene,
  'overview-branch-tasks': OverviewBranchTasksScene,
  'overview-unassigned-notes': OverviewUnassignedNotesScene,
  'link-scope': LinkScopeScene,
  'task-links': TaskLinksScene,
  'task-links-none': TaskLinksNoneScene,
  'task-links-open': TaskLinksOpenScene,
  'task-links-undo': TaskLinksUndoScene,
  'overview-refreshing': OverviewRefreshingScene,
  'mount-mismatch': MountMismatchScene,
  'foreign-stranded': () => createElement(ForeignBranchScene),
  resolve: ResolveScene,
  'resolve-select': ResolveSelectScene,
  'resolve-launch': ResolveLaunchScene,
  'resolve-bulk-launch': () => createElement(ResolveBulkScene, { stage: 'launch' }),
  'resolve-bulk-answers': () => createElement(ResolveBulkScene, { stage: 'answers' }),
  'resolve-bulk-review': () => createElement(ResolveBulkScene, { stage: 'review' }),
  'resolve-bulk-accepted': () => createElement(ResolveBulkScene, { stage: 'accepted' }),
  'resolve-bulk-retry': () => createElement(ResolveBulkScene, { stage: 'retry' }),
  'branch-comments': BranchCommentsScene,
  'branch-pr-media': BranchPrMediaScene,
  'branch-threads-new': () => createElement(BranchThreadsNewScene, { tab: 'pr' }),
  'branch-threads-new-light': () =>
    createElement(ThemedScene, {
      theme: 'light',
      children: createElement(BranchThreadsNewScene, { tab: 'pr' }),
    }),
  'branch-threads-new-comments': () => createElement(BranchThreadsNewScene, { tab: 'comments' }),
  'branch-commits': BrandHistoryScene,
  'branch-files': BrandDiffScene,
  'branch-lane-working': () => createElement(BranchLaneScene, { variant: 'working' }),
  'branch-lane-chain': () => createElement(BranchLaneScene, { variant: 'chain' }),
  'branch-narrow': BranchNarrowScene,
  'branch-push': BranchPushScene,
  'branch-reply-bundled': () => createElement(BranchReplyOnlyScene, { variant: 'bundled' }),
  'branch-reply-alone': () => createElement(BranchReplyOnlyScene, { variant: 'alone' }),
  'branch-reply-posted': () => createElement(BranchReplyOnlyScene, { variant: 'posted' }),
  'resolve-item': ResolveItemScene,
  'resolve-failed': ResolveFailedRunScene,
  'resolve-run-question': ResolveRunQuestionScene,
  'resolve-run-working': ResolveRunWorkingScene,
  'resolve-run-answered': ResolveRunAnsweredScene,
  'resolve-failed-history': ResolveFailedHistoryScene,
  'resolve-drift': ResolveDriftScene,
  'resolve-gitlab': ResolveGitlabScene,
  'resolve-bitbucket': ResolveBitbucketScene,
  board: BoardScene,
  'board-selected': BoardSelectedScene,
  'board-delete-confirm': BoardDeleteConfirmScene,
  'transcript-mount': TranscriptMountScene,
  'board-facts': BoardFactsScene,
  'board-shell': BoardShellScene,
  'lead-permission-wait': LeadPermissionScene,
  'lead-permission-long': () => createElement(LeadPermissionScene, { input: MOCK_LONG_INPUT }),
  'lead-permission-edit': () =>
    createElement(LeadPermissionScene, { toolName: 'Edit', input: MOCK_EDIT_INPUT }),
  'lead-permission-outside': () =>
    createElement(LeadPermissionScene, { input: MOCK_OUTSIDE_INPUT }),
  'lead-permission-marked': () => createElement(LeadPermissionScene, { input: MOCK_MARKED_INPUT }),
  'artifact-report': ArtifactReportScene,
  'artifact-plan-comments': ArtifactPlanCommentsScene,
  'artifact-wireframe-low': ArtifactWireframeLowScene,
  'artifact-wireframe-high': ArtifactWireframeHighScene,
  'artifact-generating': ArtifactGeneratingScene,
  'artifact-create-report': ArtifactCreateReportScene,
  'artifact-create-wireframe': ArtifactCreateWireframeScene,
  activity: ActivityTimelineScene,
  'activity-log': ActivityLogScene,
  'activity-run': ActivityRunOverviewScene,
  'activity-run-finished': ActivityRunFinishedScene,
  'activity-resolves': ActivityResolvesScene,
  'activity-question': ActivityQuestionScene,
  'activity-one-signal': ActivityOneSignalScene,
  'activity-groups': ActivityGroupsScene,
  'context-drawer': ContextDrawerScene,
  'session-ask': SessionAskScene,
  'open-questions': OpenQuestionsScene,
  'open-question-prose': OpenQuestionProseScene,
  transcript: TranscriptScene,
  'command-palette': CommandPaletteScene,
  search: SearchScene,
  'resolve-queue-shell': ResolveQueueShellScene,
  'resolve-publish-blocked': ResolvePublishBlockedScene,
  'artifacts-lens-shell': ArtifactsLensShellScene,
  'card-rails': CardRailsScene,
  providers: ProvidersScene,
  impact: ImpactScene,
  'model-picker': ModelPickerScene,
  'model-picker-cursor': ModelPickerCursorScene,
  'model-picker-codex': ModelPickerCodexScene,
  'model-picker-claude': ModelPickerClaudeScene,
  'model-picker-auto': ModelPickerAutoScene,
  'model-picker-triggers': ModelPickerTriggersScene,
  frame: FrameScene,
  'first-run': FirstRunScene,
  'first-lap': FirstLapScene,
  'overview-first-lap': FirstLapOverviewScene,
  'first-lap-publish': FirstLapPublishScene,
  'first-lap-move': FirstLapMoveScene,
  'first-lap-moving': FirstLapMovingScene,
  'first-lap-report': FirstLapReportScene,
  'board-states': BoardStatesScene,
  'session-states': SessionStatesScene,
  'sessions-menu': SessionsMenuScene,
  'session-hover': SessionHoverScene,
  'session-switcher': SessionSwitcherScene,
  'session-start': SessionStartScene,
  'workspace-states': WorkspaceStatesScene,
  'settings-app': SettingsAppScene,
  'settings-this-mac': SettingsThisMacScene,
  'settings-providers': SettingsProvidersScene,
  'settings-tools': SettingsToolsScene,
  'settings-workspace': SettingsWorkspaceScene,
  toasts: ToastsScene,
  'update-confirm': UpdateConfirmScene,
  'update-whats-new': UpdateWhatsNewScene,
  notifications: NotificationsScene,
  'notifications-light': () =>
    createElement(ThemedScene, { theme: 'light', children: createElement(NotificationsScene) }),
  changelog: ChangelogScene,
  guide: GuideScene,
  'artifact-states': ArtifactStatesScene,
  'inbox-states': InboxStatesScene,
  companion: CompanionScene,
  'review-modes': ReviewModesScene,
  'code-layers': CodeLayersScene,
  'workflow-studio': WorkflowStudioScene,
  'rules-no-limits': WorkflowStudioScene,
  'rules-teleport': RulesTeleportScene,
  'rail-ticket-ids': MountsScene,
  forms: FormsAuditScene,
  'impact-scopes': ImpactScopesScene,
  'impact-deleted': ImpactDeletedScene,
  'design-scale': DesignScaleScene,
  'run-activity-finished': () =>
    createElement(RunAgentsScene, { variant: 'finished', at: 'activity' }),
  'run-activity-finished-light': () =>
    createElement(RunAgentsScene, { variant: 'finished', at: 'activity', theme: 'light' }),
  'run-activity-running': () =>
    createElement(RunAgentsScene, { variant: 'running', at: 'activity' }),
  'run-activity-waiting': () =>
    createElement(RunAgentsScene, { variant: 'waiting', at: 'activity' }),
  'run-overview-waiting': () =>
    createElement(RunAgentsScene, { variant: 'waiting', at: 'overview' }),
  'run-activity-running-light': () =>
    createElement(RunAgentsScene, { variant: 'running', at: 'activity', theme: 'light' }),
  'run-overview-finished': () =>
    createElement(RunAgentsScene, { variant: 'finished', at: 'overview' }),
  'run-overview-finished-light': () =>
    createElement(RunAgentsScene, { variant: 'finished', at: 'overview', theme: 'light' }),
  'run-agents-finished': () => createElement(RunAgentsScene, { variant: 'finished' }),
  'run-agents-finished-light': () =>
    createElement(RunAgentsScene, { variant: 'finished', theme: 'light' }),
  'run-agents-running': () => createElement(RunAgentsScene, { variant: 'running' }),
  'run-agents-running-light': () =>
    createElement(RunAgentsScene, { variant: 'running', theme: 'light' }),
  'run-agents-small': () => createElement(RunAgentsScene, { variant: 'small' }),
  'run-agents-small-light': () =>
    createElement(RunAgentsScene, { variant: 'small', theme: 'light' }),
  'run-agents-forty': () => createElement(RunAgentsScene, { variant: 'forty' }),
  'run-agents-forty-light': () =>
    createElement(RunAgentsScene, { variant: 'forty', theme: 'light' }),
  'run-graph': () => createElement(RunGraphScene, { variant: 'tree' }),
  'run-graph-light': () => createElement(RunGraphScene, { variant: 'tree', theme: 'light' }),
  'run-graph-long': () => createElement(RunGraphScene, { variant: 'long' }),
  'run-graph-long-light': () => createElement(RunGraphScene, { variant: 'long', theme: 'light' }),
  'run-graph-refused': () => createElement(RunGraphScene, { variant: 'refused' }),
  'run-graph-refused-light': () =>
    createElement(RunGraphScene, { variant: 'refused', theme: 'light' }),
  'run-graph-agent': () =>
    createElement(RunGraphScene, { variant: 'tree', shownAgentKey: 'review' }),
  'run-graph-agent-light': () =>
    createElement(RunGraphScene, { variant: 'tree', theme: 'light', shownAgentKey: 'review' }),
  'run-graph-old': () => createElement(RunGraphScene, { variant: 'old' }),
  'run-graph-old-light': () => createElement(RunGraphScene, { variant: 'old', theme: 'light' }),
  'run-graph-retry': () => createElement(RunGraphScene, { variant: 'retry' }),
  'run-graph-retry-light': () => createElement(RunGraphScene, { variant: 'retry', theme: 'light' }),
  'activity-spine': () => createElement(ActivitySpineSessionScene, { state: 'working' }),
  'activity-agent': () =>
    createElement(ActivitySpineSessionScene, { state: 'working', clicks: ['Implementer'] }),
  'activity-long-run': () => createElement(ActivitySpineSessionScene, { state: 'done' }),
  'activity-decisions-day': ActivityDecisionsDayScene,
  'action-intents': ActionIntentsScene,
  listbox: ListboxScene,
  'features-impact-overview': FeaturesImpactOverviewScene,
  'features-newer-data': FeaturesNewerDataScene,
  'repo-status': RepoStatusScene,
  'palette-query': PaletteQueryScene,
  'palette-state': PaletteStateScene,
  'features-report-sheet': FeaturesReportSheetScene,
  'features-composer-figma-chip': FeaturesComposerFigmaChipScene,
  'features-composer-figma-error': FeaturesComposerFigmaErrorScene,
  'features-composer-figma-field': FeaturesComposerFigmaFieldScene,
  'features-composer-menu': FeaturesComposerMenuScene,
  'slack-permissions': FeaturesSlackPermissionsScene,
  'workspace-projects': WorkspaceProjectsScene,
  'brand-kickoff': BrandKickoffScene,
  'features-review-push-confirm': FeaturesReviewPushConfirmScene,
  'features-write-review': FeaturesWriteReviewScene,
  'brand-lookup': BrandLookupScene,
  'brand-slack': BrandSlackScene,
  'brand-context': BrandContextScene,
  'brand-compare': BrandCompareScene,
  'brand-diff': BrandDiffScene,
  'brand-diff-many': BrandDiffManyFilesScene,
  'brand-diff-empty': BrandDiffEmptyScene,
  'brand-diff-edits-only': BrandDiffEditsOnlyScene,
  'brand-diff-large': BrandDiffLargeScene,
  'brand-diff-unpushed': BrandDiffUnpushedScene,
  'diff-notes': DiffNotesScene,
  'brand-history': BrandHistoryScene,
  'brand-history-plan': BrandHistoryPlanScene,
  'brand-history-trial': BrandHistoryTrialScene,
  'brand-history-stopped': BrandHistoryStoppedScene,
  'brand-history-result': BrandHistoryResultScene,
  'brand-history-squash': BrandHistorySquashScene,
  'brand-limits': BrandLimitsScene,
  'brand-codex': BrandCodexScene,
  'brand-storage': BrandStorageScene,
  'story-bring': StoryBringScene,
  'story-run': StoryRunScene,
  'story-review': StoryReviewScene,
  'story-start': StoryStartScene,
  'demo-storage': DemoStorageScene,
  'brand-security-findings': BrandSecurityFindingsScene,
  'brand-tools': BrandToolsScene,
  'agent-brief': AgentBriefScene,
  'agent-brief-question': AgentBriefQuestionScene,
  'scribe-proposal-creating': ScribeProposalCreatingScene,
  'scribe-proposal-failed': ScribeProposalFailedScene,
  'scribe-proposal-transcript': ScribeProposalTranscriptScene,
  'fix-run': FixRunScene,
  'fix-run-question': FixRunQuestionScene,
  'resolve-transcript-drawer': FixRunQuestionScene,
  'resolve-transcript-drawer-multi': FixRunMultiScene,
  'resolve-transcript-drawer-multi-done': FixRunMultiDoneScene,
  'space-diff-split': SpaceDiffSplitScene,
  'space-diff-comment': SpaceDiffCommentScene,
  'crash-report': CrashReportScene,
  ...ONBOARDING_SCENES,
  ...NOGIT_SCENES,
  ...NOGIT_CHANGES_SCENES,
};
