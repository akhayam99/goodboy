import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const MANAGE_SESSIONS_GUIDE = {
  path: SITE.guides.sessions,
  published: '2026-12-04',
  updated: '2026-12-04',
  title: 'Manage multiple coding agent sessions without losing track',
  navLabel: GUIDE_NAV.sessions,
  description:
    'How to run several Claude Code, Codex or Cursor sessions at once: one task per session, a worktree each, and a clear view of which one is waiting on you.',
  summary: 'Run fewer sessions than you think, keep each one small, and never miss one that waits.',
  definition:
    'Running several coding agent sessions works when each session has one task and its own copy of the code, and when you can see at a glance which session is waiting for you. Past two or three sessions, the limit is your review time, not the agents.',
  sections: [
    {
      id: 'bottleneck',
      heading: 'The limit is your attention',
      paragraphs: [
        'Developers who compare setups in public threads mostly run two to five sessions at once. The ones who tried more report the same thing: they spent more time catching up on each session than building.',
        'Every session ends in a diff you have to read. Add a session only when you keep up with the reviews of the ones you have.',
      ],
    },
    {
      id: 'one-task',
      heading: 'One task per session, one worktree per task',
      paragraphs: [
        'Give each session a single goal you can describe in a sentence, such as retrying a failed refund in payments-api. Two goals in one session give you one diff with two sets of mistakes in it.',
        'Give each session its own git worktree. Two agents in the same folder overwrite each other, and you find out at merge time. Merge small tasks often, because a pile of old worktrees is its own mess.',
      ],
      links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
    },
    {
      id: 'touchpoints',
      heading: 'Step in at the plan and at the review',
      paragraphs: [
        'Read the plan before the agent writes code, then leave it alone until it has a result. Answering small questions in five sessions at once is what wears people out.',
        "In Goodboy a session keeps its goal, its decisions and a running summary, so when you come back to it you don't have to reread the whole conversation.",
      ],
      links: [{ label: 'Multi-agent coding workflow', href: SITE.guides.workflow }],
    },
    {
      id: 'waiting',
      heading: 'See which session is waiting on you',
      paragraphs: [
        'In terminal tabs, a session that asked you a question looks the same as one that is working. It can sit there for an hour.',
        'Goodboy puts every session on a board with five lanes: Open, Running, In review, Done and Archive. A session that needs you shows as a yellow card at the top of Running, oldest first, with the question and how long it has waited. ⌥⌘↓ jumps to the next one, and the app icon counts them while Goodboy is in the background.',
      ],
      links: [
        { label: 'Needs you', href: `${SITE.doc('board')}#needs-you` },
        { label: 'Stage board', href: `${SITE.doc('board')}#stage-board` },
        { label: 'Notifications', href: `${SITE.doc('switching')}#notifications` },
      ],
    },
    {
      id: 'mixed',
      heading: 'Mix agents without mixing views',
      paragraphs: [
        'You may use Claude Code for one task and Codex or Cursor for another. The board groups sessions by what they are doing, not by which agent runs them, so they all show up in the same lanes.',
      ],
      links: [{ label: 'Use several coding agents together', href: SITE.guides.together }],
    },
    {
      id: 'cost',
      heading: 'Watch usage per session',
      paragraphs: [
        'Usage grows with every session you add. In Goodboy, rest the pointer on a session card to see its cost. The top bar shows how much of your Claude and Codex plans is left. Set a limit for a session before you leave it running.',
      ],
      links: [
        { label: 'Usage limits chip', href: `${SITE.doc('providers')}#usage-limits-chip` },
        { label: 'Control coding agent costs', href: SITE.guides.costs },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'How many coding agent sessions can I run at once?',
        answer:
          "Start with two or three. Add one when you're keeping up with the reviews. Some people run ten, but most who tried report that catching up on each session cost more than it saved.",
      },
      {
        question: 'How do I know which Claude Code session needs my input?',
        answer:
          'In terminal tabs you have to check each one. In Goodboy the session moves to the top of the Running lane as a yellow card with the question, and the app icon shows how many are waiting.',
      },
      {
        question: 'Do I need a separate worktree for every session?',
        answer:
          'Yes, if the sessions change code in the same repository. Otherwise the agents overwrite each other. Goodboy creates one for each branch of a session.',
      },
      {
        question: 'Can I see Claude Code and Codex sessions together?',
        answer:
          'Yes. In Goodboy they sit on the same board, and sessions of every other connected agent do too.',
      },
    ],
  },
  cta: {
    heading: 'See every agent session in one place',
    lead: 'Install Goodboy, start a session for each goal and let the board tell you which one needs you.',
  },
  related: [SITE.guides.parallel, SITE.guides.worktrees, SITE.guides.together],
} as const satisfies Guide;
