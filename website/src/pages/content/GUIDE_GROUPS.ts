import { SITE } from '../../lib/site';

const { guides } = SITE;

export const GUIDE_GROUPS = [
  {
    id: 'start',
    title: 'Understand the terms',
    paths: [guides.agenticIde, guides.orchestrator, guides.glossary],
  },
  {
    id: 'parallel',
    title: 'Run several agents at once',
    paths: [
      guides.parallel,
      guides.worktrees,
      guides.claudeSessions,
      guides.sessions,
      guides.workflow,
      guides.together,
      guides.multiRepo,
    ],
  },
  {
    id: 'context',
    title: 'Keep the context',
    paths: [guides.handoff, guides.forget, guides.agentsMd],
  },
  { id: 'review', title: 'Review the work', paths: [guides.reviewPrs, guides.review] },
  { id: 'cost', title: 'Control costs and models', paths: [guides.costs, guides.local] },
] as const;
