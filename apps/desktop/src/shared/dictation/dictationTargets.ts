export const DICTATION_TARGETS = {
  agentMessage: 'Message to the agent',
  agentAnswer: 'Answer to the agent',
  startTask: 'Task to start',
  leadMessage: 'Message to the Lead',
  askSession: 'Ask about this session',
  workspaceChat: 'Workspace chat',
  conversationReply: 'Reply in the conversation',
  paletteSearch: 'Search or run',
  noteBox: 'Notes',
} as const;

export type DictationTargetName = (typeof DICTATION_TARGETS)[keyof typeof DICTATION_TARGETS];
