import type { DrawerContent } from './state';

export const drawerKey = (content: DrawerContent): string => {
  switch (content.kind) {
    case 'check-analysis':
      return `check-analysis:${content.payload.sessionId}:${content.payload.checkUrl}`;
    case 'explore-file':
      return `explore-file:${content.payload.sessionDir}:${content.payload.entry.relPath}`;
    case 'artifact':
      return `artifact:${content.payload.artifactId}:${content.payload.tab}`;
    case 'artifact-document':
      return `artifact-document:${content.payload.artifactId}:${content.payload.revision ?? 'current'}`;
    case 'plan-part':
      return `plan-part:${content.payload.planId}:${content.payload.index}`;
    case 'scriptRun':
      return `scriptRun:${content.payload.mountId ?? ''}:${content.payload.scriptKey}`;
    case 'scripts':
      return 'scripts';
    case 'conversation':
      return `conversation:${content.payload.threadId}`;
    case 'new':
      return 'new';
    case 'transcript':
      return `transcript:${content.payload.agentId}`;
    case 'fix-comments':
      return `fix-comments:${content.payload.mountId ?? ''}`;
    case 'terminal':
      return `terminal:${content.payload.terminalId}`;
    case 'browser':
      return 'browser';
    case 'monitoring':
      return 'monitoring';
    case 'ask':
      return 'ask';
    case 'pull-request':
      return `pull-request:${content.payload.mountId}`;
    case 'history-versions':
      return `history-versions:${content.payload.mountId}`;
    case 'file-diff':
      return `file-diff:${
        content.payload.source.kind === 'commit'
          ? `${content.payload.source.repo}@${content.payload.source.sha}`
          : content.payload.source.worktreePath
      }:${content.payload.path ?? ''}${content.payload.whole === undefined ? '' : ':whole'}`;
    case 'identifier-peek':
      return `identifier-peek:${content.payload.worktreePath}:${content.payload.word}`;
    case 'lead-notes':
      return 'lead-notes';
    case 'lead-agents':
      return `lead-agents:${content.payload.rootAgentId}`;
    case 'calendar-event':
      return `calendar-event:${content.payload.eventId}`;
    case 'calendar-more':
      return `calendar-more:${content.payload.keys.join(',')}`;
    case 'calendar-add':
      return 'calendar-add';
    case 'calendar-notes':
      return 'calendar-notes';
    case 'calendar-meeting':
      return `calendar-meeting:${content.payload.meetingId}`;
    default: {
      const exhaustive: never = content;
      return String(exhaustive);
    }
  }
};
