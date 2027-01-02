export const GUIDE_CONTROLS: Readonly<
  Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>
> = {
  overview: {
    Setup: {
      'Go on': 'features/onboarding/SetupLine/index.tsx',
    },
  },
  board: {
    'Lanes and Sessions': {
      Filter: 'features/workspace/components/StageBoard/SessionFilterPopover/index.tsx',
    },
  },
  tasks: {
    'Start from anything': {
      'Review pull request': 'features/inbox/startFromRecord.ts',
    },
    'Task links': {
      Linked: 'features/session/components/LinkedWork/LinkedWorkList.tsx',
      'Move to': 'features/actions/kinds/task.ts',
      'Remove from this branch': 'features/actions/kinds/task.ts',
      Unlink: 'features/actions/kinds/task.ts',
      Undo: 'store/slices/undo/index.ts',
      Activity: 'features/session/components/SessionOverviewPane/OverviewLog.tsx',
      'Re-link': 'features/session/hooks/useTimelineOpen/index.ts',
    },
    'Integration pages': {
      Renew: 'features/connections/components/ConnectionsIndex/ToolRow.tsx',
      'Ask first': 'features/integrations/slack/SlackSettings/SlackAgentPolicy/index.tsx',
    },
  },
  chat: {
    Chats: {
      Pinned: 'features/workspace-chat/components/ChatList/index.tsx',
      Today: 'features/workspace-chat/components/ChatList/index.tsx',
      'This week': 'features/workspace-chat/components/ChatList/index.tsx',
      Earlier: 'features/workspace-chat/components/ChatList/index.tsx',
      Archived: 'features/workspace-chat/components/ChatList/ChatArchivedView.tsx',
    },
    'Start work from chat': {
      'Start a run': 'features/session/startRun/runRouteCopy.ts',
    },
  },
  team: {
    'For you': {
      Done: 'features/team/components/TeamReader/TeamReaderBar.tsx',
    },
  },
  calendar: {
    'Day and Week': {
      Day: 'features/calendar/components/CalendarPage/CalendarToolbar.tsx',
    },
    'Before a call': {
      'Join call': 'features/calendar/components/CalendarEventDetail/CallActions.tsx',
      'Copy link': 'features/calendar/components/CalendarEventDetail/CallActions.tsx',
    },
    'Connect a calendar': {
      'Add a link': 'features/calendar/connect/CalendarConnectActions.tsx',
    },
  },
  voice: {
    'The chat': {
      Undo: 'features/voice/components/AssistantPane/ActionRow.tsx',
      Retry: 'features/voice/components/AssistantPane/ActionRow.tsx',
    },
  },
  workflows: {
    'Built in and your own': {
      Refactor: 'packages/core/src/workflows/library.ts',
      'Plan and ship': 'packages/core/src/workflows/library.ts',
      'Fix a bug': 'packages/core/src/workflows/library.ts',
      'New workflow':
        'features/workflows/components/WorkflowStudio/WorkflowList/WorkflowListActions.tsx',
      Duplicate: 'features/actions/kinds/workflow.ts',
      'Restore built-in workflows':
        'features/workflows/components/WorkflowStudio/WorkflowList/index.tsx',
    },
    'Start one': {
      'Start a run':
        'features/workflows/components/WorkflowStudio/WorkflowList/WorkflowListRow.tsx',
      'Keep steps': 'features/session/startRun/runRouteCopy.ts',
      'May change steps': 'features/session/startRun/runRouteCopy.ts',
    },
  },
  impact: {
    Spend: {
      'Monthly limit': 'features/budget/components/spend/ProviderPanel.tsx',
    },
  },
  providers: {
    Limit: {
      'Monthly limit': 'features/budget/components/spend/ProviderPanel.tsx',
      'Warn at': 'features/budget/components/spend/CapEditor.tsx',
    },
  },
  help: {
    'Update ready': {
      'Restart now': 'features/updater/hooks/useUpdateCard/index.ts',
      Retry: 'features/updater/hooks/useUpdateCard/index.ts',
    },
    'Check for Updates': {
      'Updates and backup': 'features/settings/pages/appSections.ts',
    },
    'Report a bug': {
      'Report a bug': 'features/help/HelpPanel/HelpFoot.tsx',
      'What gets sent': 'packages/ui/src/components/ReportSheet/index.tsx',
    },
  },
  folders: {
    'Start from scratch': {
      'New workspace': 'features/workspace/components/WorkspaceSwitcher/SwitcherFoot.tsx',
      Publish: 'features/workspace/folderGitActionLabel.ts',
    },
  },
  'plain-folders': {
    Changes: {
      'Undo restore': 'features/chat/components/TurnChangesCard/index.tsx',
    },
  },
  kickoff: {
    'Start from Tasks': {
      'New session': 'features/session/components/SessionDraftPane/index.tsx',
    },
    'Pin folders': {
      'Auto picks': 'features/session/startKind/startKindCopy.ts',
      Starred: 'shared/components/ProjectPicker/projectPickerOptions.tsx',
      Recent: 'shared/components/ProjectPicker/projectPickerOptions.tsx',
      'All projects': 'shared/components/ProjectPicker/projectPickerOptions.tsx',
    },
    'New menu': {
      'Start a run': 'features/session/startRun/runRouteCopy.ts',
      'Write a report': 'shared/lib/startCopy.ts',
      'Draw a wireframe': 'shared/lib/startCopy.ts',
    },
  },
  shell: {
    'Places rail': {
      'New session': 'app/hooks/useNewSessionState/index.ts',
    },
    Sessions: {
      Pin: 'features/actions/kinds/session.ts',
      Pinned: 'features/workspace/components/PinnedSessions/index.tsx',
    },
    'Session actions': {
      'Remove from session': 'features/actions/kinds/mount.ts',
      New: 'features/actions/NewFormMenuList.tsx',
      Rename: 'features/actions/kinds/session.ts',
      Pin: 'features/actions/kinds/session.ts',
      'Link a task': 'features/actions/kinds/session.ts',
      Archive: 'features/actions/kinds/session.ts',
      Delete: 'features/actions/kinds/session.ts',
    },
  },
  agents: {
    'Give to the Lead': {
      Retry: 'features/auto/decisions/leadDecisionNodeOf.tsx',
    },
    Overview: {
      'Needs you': 'features/session/components/SessionOverviewPane/NeedsYouSection.tsx',
      Now: 'features/session/components/SessionOverviewPane/NowSection/index.tsx',
      Next: 'features/session/components/SessionOverviewPane/NextSection.tsx',
      Activity: 'features/session/components/SessionOverviewPane/OverviewLog.tsx',
    },
  },
  context: {
    Decisions: {
      Undo: 'features/decisions/components/DecisionLine.tsx',
    },
    'Running summary': {
      State: 'packages/core/src/context/summary-document.ts',
      Next: 'packages/core/src/context/summary-document.ts',
      Learned: 'packages/core/src/context/summary-document.ts',
      'Where it stands': 'features/session/components/ContextDrawer/index.tsx',
    },
    'Context tab': {
      'Update now': 'features/session/components/ContextDrawer/ContextUpdateMenu.tsx',
    },
    Explanations: {
      'Explain more about': 'shared/components/ProfileForm/index.tsx',
      'About you': 'features/settings/pages/appSections.ts',
      Explanations: 'shared/components/Learnings/WorkspaceLearnings.tsx',
      Dismiss: 'shared/components/Learnings/LearningRow.tsx',
      Undo: 'features/decisions/components/DecisionLine.tsx',
    },
  },
  review: {
    'Pull request': {
      'Write with Scribe': 'features/integrations/components/CreateReviewForm/ScribeBar.tsx',
    },
    Comments: {
      'Needs you': 'features/resolve/commentProjection.ts',
      Working: 'features/resolve/commentProjection.ts',
      Done: 'features/resolve/commentProjection.ts',
      Fix: 'features/actions/kinds/reviewCommentRunActions.ts',
      Reply: 'features/actions/kinds/reviewComment.ts',
      Skip: 'features/actions/kinds/reviewComment.ts',
    },
    'Fix comments': {
      Push: 'features/branch/branchPrimary.ts',
    },
    Changes: {
      Changed: 'features/diff/components/ChangeTree/ModeControl.tsx',
      'All files': 'features/diff/components/ChangeTree/ModeControl.tsx',
      Approve: 'features/actions/kinds/writeReview.ts',
      'Request changes': 'features/actions/kinds/writeReview.ts',
      'Submit comments': 'features/actions/kinds/writeReview.ts',
    },
    Checks: {
      Failing: 'features/integrations/github/checksRollup.ts',
      Running: 'features/integrations/github/checksRollup.ts',
      Passed: 'features/integrations/github/checksRollup.ts',
      Skipped: 'features/integrations/github/checksRollup.ts',
      'Cause found': 'features/live-state/itemWork/itemWorkWords.ts',
      'Review fix': 'features/live-state/itemWork/itemWorkWords.ts',
      'Apply fix': 'features/branch/components/CheckAnalysisDrawer/ProposedFix.tsx',
      Push: 'features/branch/branchPrimary.ts',
    },
  },
  commits: {
    'Shape the history': {
      'Not pushed': 'features/history/components/CommitsHistory/HistoryCommitMetadata.tsx',
    },
    'Undo and versions': {
      Redo: 'features/history/components/CommitsHistory/HistoryActions.tsx',
      'Previous versions': 'features/history/components/CommitsHistory/HistoryVersionsLink.tsx',
      'Reset branch to this version':
        'features/history/components/HistoryVersionsDrawer/HistoryVersionRow.tsx',
    },
    'Conflicts stop an edit': {
      'Rewrite with an agent':
        'features/history/components/CommitsHistory/HistoryLiveNotice/index.tsx',
    },
    'A rebase conflict asks': {
      'Start new Lead': 'features/actions/kinds/mount.ts',
      'Resolve in terminal': 'features/history/components/RebaseStopPanel.tsx',
      'Abort rebase': 'features/history/components/RebaseStopPanel.tsx',
      'Add a hint': 'shared/components/StartHint.tsx',
    },
    'Rebase all': {
      'Rebase all': 'features/actions/kinds/sessionRebaseActions.ts',
      Rebasing: 'features/history/rebaseJob.ts',
      Waiting: 'features/history/rebaseJob.ts',
      Conflict: 'features/history/rebaseJob.ts',
      Abort: 'features/actions/kinds/sessionRebaseActions.ts',
    },
  },
  artifacts: {
    'One list': {
      Plans: 'features/artifacts/artifactPresentation.ts',
      Reports: 'features/artifacts/artifactPresentation.ts',
      Wireframes: 'features/artifacts/artifactPresentation.ts',
      'Run plan': 'features/plans/planPrimaryOf.ts',
      Approve: 'features/actions/kinds/artifact.ts',
    },
    Plans: {
      'Run plan': 'features/plans/planPrimaryOf.ts',
    },
    'Comments on a plan': {
      'Send to planner': 'features/artifacts/components/PlanComments/PlanCommentBar/index.tsx',
      Addressed: 'features/artifacts/components/PlanComments/CommentCard.tsx',
    },
    Reports: {
      Outline: 'features/reports/components/ReportStudio/ReportOutlineNav.tsx',
    },
  },
  monitoring: {
    Groups: {
      'Pin a port': 'features/monitoring/components/MonitoringStudio/PinPortPopover.tsx',
      'Outside Goodboy': 'features/monitoring/components/MonitoringStudio/OutsideGroup.tsx',
    },
    Rows: {
      'Show hidden ports': 'features/monitoring/components/MonitoringStudio/HiddenFooter.tsx',
      Stop: 'features/actions/kinds/port.ts',
      Pin: 'features/actions/kinds/port.ts',
      Hide: 'features/actions/kinds/port.ts',
      'Copy URL': 'features/actions/kinds/port.ts',
    },
    Stop: {
      'Force stop': 'features/actions/kinds/port.ts',
    },
  },
  keyboard: {
    'Search or run': {
      Next: 'features/palette/commandList.ts',
      'Ask in chat': 'features/palette/sources/askEntries.ts',
    },
  },
  'workspace-page': {
    Tabs: {
      Back: 'app/components/AppTopBar/NavCluster/HistoryArrow.tsx',
    },
    'Order of models': {
      On: 'features/providers/policy/policyStateLabel.ts',
      Backup: 'features/providers/policy/policyStateLabel.ts',
      Off: 'features/providers/policy/policyStateLabel.ts',
    },
    'Models by weight': {
      Standard: 'features/providers/components/ProviderStudio/WeightsBand/weightCopy.ts',
      Light: 'features/providers/components/ProviderStudio/WeightsBand/weightCopy.ts',
    },
    Rules: {
      Initiative: 'features/workspace/rulesSection.ts',
      Limits: 'features/workspace/rulesSection.ts',
      Instructions: 'features/workspace/rulesSection.ts',
    },
    'Secrets and trust': {
      Initiative: 'features/workspace/rulesSection.ts',
      'Secrets in saved scripts': 'features/settings/secretsRow.ts',
      'Flag again': 'features/settings/components/SettingsStudio/SecurityFindingsSection.tsx',
      'Trusted repositories': 'features/settings/components/SettingsStudio/RepoTrustSection.tsx',
    },
  },
  answer: {
    'How far it goes': {
      'Runs with a Lead': 'features/workflows/levelSettingCopy.ts',
      Initiative: 'features/workspace/rulesSection.ts',
      'Permission rules': 'features/permissions/permissionRulesLabel.ts',
    },
    'First check and stop': {
      'Switch to': 'features/auto/chat/holdCardOf.ts',
      'Continue with': 'features/auto/chat/holdCardOf.ts',
      'Stop the run': 'features/auto/chat/holdCardOf.ts',
    },
    'Open questions': {
      'Needs you': 'features/session/components/SessionOverviewPane/NeedsYouSection.tsx',
    },
    'Talking to an agent': {
      Continue: 'features/actions/kinds/agentContinueAction.ts',
      'Not delivered': 'features/chat/components/ChatInput/queuedRowsOf.ts',
      Retry: 'features/chat/queuedMessages/queuedActionLabels.ts',
    },
    'Forbid something': {
      Initiative: 'features/workspace/rulesSection.ts',
      'Permission rules': 'features/permissions/permissionRulesLabel.ts',
      'Add rule': 'features/permissions/components/PermissionsSettings/index.tsx',
      Never: 'features/permissions/components/PermissionsSettings/AddRuleForm.tsx',
      'This workspace': 'features/permissions/components/PermissionsSettings/AddRuleForm.tsx',
      'All workspaces': 'features/permissions/components/PermissionsSettings/AddRuleForm.tsx',
    },
    'Approve a plan': {
      Approve: 'features/actions/kinds/artifact.ts',
      Edit: 'features/artifacts/components/ArtifactDocumentDrawer/PlanDrawerReadingActions.tsx',
    },
    Limit: {
      Limits: 'features/workspace/rulesSection.ts',
    },
  },
  settings: {
    'Copy and restore': {
      'Copy settings from a workspace': 'features/actions/kinds/workspacePage.ts',
      'Put every rule back to default': 'features/actions/kinds/workspacePage.ts',
      Reset: 'features/settings/components/SettingsStudio/SettingRow.tsx',
    },
    'Old branches': {
      Worktrees: 'features/storage/components/StoragePage/WorktreeSection.tsx',
      'Recently deleted': 'features/storage/components/BranchesPage/RecentlyDeletedBranches.tsx',
    },
    'Export and import': {
      'Restore backup': 'app/components/BootSplash/NewerDatabaseScreen.tsx',
      Quit: 'app/components/BootSplash/NewerDatabaseScreen.tsx',
      'Never included': 'features/backup/components/BackupPage/NeverIncluded.tsx',
    },
  },
};
