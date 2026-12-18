export const DICTATION_TARGETS = {
  agentMessage: 'Message to the agent',
  agentAnswer: 'Answer to the agent',
  leadMessage: 'Message to the Lead',
  askSession: 'Ask about this session',
  askWorkspace: 'Ask about this workspace',
  workspaceChat: 'Workspace chat',
  conversationReply: 'Reply in the conversation',
  voiceBox: 'Voice command box',
  paletteSearch: 'Search or run',
} as const;

export type DictationTargetName = (typeof DICTATION_TARGETS)[keyof typeof DICTATION_TARGETS];
