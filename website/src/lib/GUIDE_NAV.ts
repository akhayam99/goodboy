import type { SITE } from './site';

export const GUIDE_NAV = {
  worktrees: 'Git worktrees',
  parallel: 'Parallel agents',
  review: 'Fix PR comments',
  handoff: 'Context handoff',
  costs: 'Control costs',
  together: 'Use agents together',
  multiRepo: 'Multi-repo changes',
  glossary: 'Glossary',
  agentsMd: 'AGENTS.md vs CLAUDE.md',
  forget: 'Why agents forget',
  workflow: 'Multi-agent workflow',
  reviewPrs: 'Review agent PRs',
  sessions: 'Manage sessions',
  claudeSessions: 'Claude Code sessions',
  agenticIde: 'Agentic IDE vs ADE',
  local: 'Run agents locally',
  orchestrator: 'Agent orchestrator',
} as const satisfies Record<keyof typeof SITE.guides, string>;
