import { NAMES } from '../../../shared/utils/names';

export const REPORT_COPY = {
  failedLabel: 'Report failed',
  undoFailedLabel: "Couldn't undo the report",
  changedElsewhereLine: 'The report changed in another window, so nothing was undone.',
  noAgentLine: "That agent isn't connected. Connect it or pick another.",
  noTranscriptLine: 'There is no transcript to report on.',
  noWorkspaceLine: 'Open a workspace first.',
  timedOutLine: 'The provider took too long to answer.',
  invalidLine: 'The reply was not a report we can read.',
  noReportLine: 'No report yet.',
  noActionsLine: 'No actions in this report.',
  addTodoLabel: 'Add as todo',
  startSessionLabel: NAMES.start,
  createSessionLabel: 'Create session',
  cancelLabel: 'Cancel',
  todoAddedLine: 'Added to your todos',
  sessionAddedLine: 'Session created',
  decisionsLabel: 'Decisions',
  actionsLabel: 'Actions',
  sentLabel: 'What is sent',
} as const;
