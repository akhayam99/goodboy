export const GUIDE_CONTROLS: Readonly<
  Record<string, Readonly<Record<string, ReadonlyArray<string>>>>
> = {
  overview: {
    Setup: ['Go on'],
  },
  board: {
    'Lanes and Sessions': ['Filter'],
  },
  tasks: {
    'Start from anything': ['Review pull request'],
    'Task links': [
      'Linked',
      'Move to',
      'Remove from this branch',
      'Unlink',
      'Undo',
      'Log',
      'Re-link',
    ],
    'Integration pages': ['Renew', 'Ask first'],
  },
  chat: {
    Chats: ['Pinned', 'Today', 'This week', 'Idle', 'Archived'],
    'Start work from chat': ['Start a run'],
  },
  team: {
    'For you': ['Done'],
  },
  calendar: {
    'Day and Week': ['Day'],
    'Before a call': ['Join call', 'Copy link'],
    'Connect a calendar': ['Add a link'],
  },
  'workspace-page': {
    Tabs: ['Back'],
  },
  voice: {
    'The chat': ['Undo', 'Retry'],
  },
  workflows: {
    'Built in and your own': [
      'Refactor',
      'Plan and ship',
      'Fix a bug',
      'New workflow',
      'Duplicate',
      'Restore built-in workflows',
    ],
    'Start one': ['Start a run', 'Keep steps', 'May change steps'],
    'First check and stop': ['Switch to', 'Continue with', 'Stop the run'],
    'Open questions': ['Needs you'],
  },
  impact: {
    Spend: ['Monthly limit'],
  },
  providers: {
    Limit: ['Monthly limit', 'Warn at'],
  },
  settings: {
    'Copy and restore': ['Restore defaults', 'Reset'],
    'This Mac pages': [
      'Voice and meetings',
      'Editor, terminal, git',
      'Keyboard shortcuts',
      'Storage',
      'Updates and backup',
    ],
    'Export and import': ['Never included'],
    'Backup before a data update': ['Restore backup', 'Quit'],
  },
  help: {
    'Update ready': ['Restart now', 'Retry'],
    'Check for Updates': ['Updates and backup'],
    'Report a bug': ['Report a bug', 'What gets sent'],
  },
  folders: {
    'Start from scratch': ['New workspace', 'Publish'],
  },
  'plain-folders': {
    Changes: ['Undo restore'],
  },
  kickoff: {
    'Start from Tasks': ['New session'],
    'Pin folders': ['Auto picks', 'Starred', 'Recent', 'All projects'],
    'New menu': ['Start a run', 'Write a report', 'Draw a wireframe'],
  },
  shell: {
    'Places rail': ['New session'],
    Sessions: ['Pinned'],
    'Pin a session': ['Pinned'],
    'Session actions': [
      'Remove from session',
      'New',
      'Rename',
      'Pin',
      'Link a task',
      'Archive',
      'Delete',
    ],
  },
  agents: {
    'Talking to an agent': ['Continue', 'Not delivered', 'Retry'],
    'Give to the Lead': ['Blocked', 'Retry'],
    Overview: ['Needs you', 'Now', 'Next', 'Activity'],
  },
  context: {
    Decisions: ['Undo'],
    'Running summary': ['State', 'Next', 'Learned', 'Where it stands'],
    'Context tab': ['Update now'],
    Explanations: ['Explain more about', 'About you', 'Explanations', 'Dismiss', 'Undo'],
  },
  review: {
    'Pull request': ['Write with Scribe'],
    Comments: ['Needs you', 'Working', 'Done', 'Fix', 'Reply', 'Skip'],
    'Fix comments': ['Push'],
    Changes: ['Changed', 'All files', 'Approve', 'Request changes', 'Submit comments'],
    Checks: [
      'Failing',
      'Running',
      'Passed',
      'Skipped',
      'Cause found',
      'Review fix',
      'Apply fix',
      'Push',
    ],
  },
  commits: {
    'Shape the history': ['Not pushed'],
    'Undo and versions': ['Redo', 'Previous versions', 'Reset branch to this version'],
    'Conflicts stop an edit': ['Rewrite with an agent'],
    'A rebase conflict asks': [
      'Start new Lead',
      'Resolve in terminal',
      'Abort rebase',
      'Add a hint',
    ],
    'Rebase all': ['Rebase all', 'Rebasing', 'Queued', 'Conflict', 'Abort'],
  },
  artifacts: {
    'One list': ['Plans', 'Reports', 'Wireframes', 'Run plan', 'Approve'],
    Plans: ['Run plan'],
    'Plan beside the planner': ['Approve', 'Run plan', 'Edit'],
    'Comments on a plan': ['Send to planner', 'Addressed'],
    Reports: ['Outline'],
  },
  monitoring: {
    Groups: ['Pin a port', 'Outside Goodboy'],
    Rows: ['Stop', 'Pin', 'Hide', 'Copy address'],
    Stop: ['Force stop'],
    'Hidden ports': ['Show hidden ports'],
  },
  models: {
    Order: ['On', 'Backup', 'Off'],
    'Models by weight': ['Standard', 'Light'],
  },
  storage: {
    Branches: [
      'Worktrees',
      'Recently deleted',
      'Ask first',
      'Delete on this',
      'Delete here and on origin',
    ],
    'Secrets in saved scripts': ['Permissions', 'Flag again'],
  },
  keyboard: {
    'Search or run': ['Next', 'Ask in chat'],
  },
  tips: {
    'Work down Needs you': ['Needs you'],
  },
};
