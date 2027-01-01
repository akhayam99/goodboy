import { SITE } from '../../lib/site';

const { guides } = SITE;

export const GUIDE_GROUPS = [
  {
    id: 'start',
    title: 'Understand the terms',
    paths: [guides.agenticIde, guides.orchestrator, guides.glossary],
  },
  {
    id: 'app',
    title: 'Choose an app for your agents',
    paths: [
      guides.compareTools,
      guides.conductor,
      guides.gui,
      guides.claudeGui,
      guides.codexGui,
      guides.linux,
      guides.openSource,
    ],
  },
  {
    id: 'parallel',
    title: 'Run several agents at once',
    paths: [
      guides.parallel,
      guides.worktrees,
      guides.claudeSessions,
      guides.sessions,
      guides.kanban,
      guides.workflow,
      guides.together,
      guides.multiRepo,
    ],
  },
  {
    id: 'context',
    title: 'Keep the context',
    paths: [guides.context, guides.handoff, guides.forget, guides.agentsMd],
  },
  { id: 'review', title: 'Review the work', paths: [guides.reviewPrs, guides.review] },
  {
    id: 'cost',
    title: 'Control costs and limits',
    paths: [guides.costs, guides.limits, guides.claudeLimit, guides.local],
  },
] as const;
