import { LEAD_AGENT_NAMES } from '../lib/leadAgentNames';
import { SITE } from '../lib/site';
import { ADE_GUIDE } from '../pages/content/adeGuide';
import { guideTitle } from './guideTitle';
import { LATEST_DATE } from './LATEST_DATE';
import type { PageMeta } from './PageMeta';

const HOME = { name: 'Home', path: '/' };

export const STATIC_PAGES = {
  home: {
    path: '/',
    title: 'Goodboy: agentic development environment for coding agents',
    description: `Free agentic development environment (ADE) for ${LEAD_AGENT_NAMES} coding agents.`,
    ogType: 'website',
    kind: 'home',
    crumbs: [HOME],
    lastmod: LATEST_DATE,
    isIndexed: true,
  },
  features: {
    path: SITE.features,
    title: 'Goodboy features: workflows, git worktrees and agent review',
    description:
      'See how Goodboy splits a goal into agent steps, gives each branch its own worktree, and lets you review the work and cap its spend.',
    ogType: 'website',
    kind: 'features',
    crumbs: [HOME, { name: 'Features', path: SITE.features }],
    lastmod: LATEST_DATE,
    isIndexed: true,
  },
  ade: {
    path: SITE.ade,
    title: guideTitle({ title: ADE_GUIDE.title }),
    description:
      'What an agentic development environment (ADE) is, why some call it an agent development environment, how it differs from an IDE and what it has to do.',
    ogType: 'article',
    kind: 'guide',
    crumbs: [
      HOME,
      { name: 'Guides', path: SITE.guidesIndex },
      { name: 'Agentic development environment', path: SITE.ade },
    ],
    published: ADE_GUIDE.published,
    lastmod: ADE_GUIDE.updated,
    isIndexed: true,
  },
  privacy: {
    path: SITE.privacy,
    title: 'Privacy policy: how Goodboy handles your data',
    description:
      'What goodboy-ai.dev collects, why, who processes it, how long it is kept and how to use your rights. The Goodboy app itself sends no telemetry.',
    ogType: 'website',
    kind: 'legal',
    crumbs: [HOME, { name: 'Privacy policy', path: SITE.privacy }],
    lastmod: '2026-12-25',
    isIndexed: true,
  },
  cookies: {
    path: SITE.cookies,
    title: 'Cookie policy: what Goodboy sets and when',
    description:
      'The cookies and trackers goodboy-ai.dev uses, which load only after you accept, and how to change your choice at any time.',
    ogType: 'website',
    kind: 'legal',
    crumbs: [HOME, { name: 'Cookie policy', path: SITE.cookies }],
    lastmod: '2026-12-25',
    isIndexed: true,
  },
  notFound: {
    path: '/404',
    title: 'Page not found | Goodboy',
    description: "This page isn't on goodboy-ai.dev. The home page, the features and the docs are.",
    ogType: 'website',
    kind: 'not-found',
    crumbs: [],
    isIndexed: false,
  },
} as const satisfies Record<string, PageMeta>;
