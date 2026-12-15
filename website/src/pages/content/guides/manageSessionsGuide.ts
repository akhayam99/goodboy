import { GUIDE_CAPTURES } from '../../../lib/GUIDE_CAPTURES';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const MANAGE_SESSIONS_GUIDE = {
  path: SITE.guides.sessions,
  published: '2026-12-04',
  updated: '2026-12-12',
  title: 'Manage multiple coding agent sessions without losing track',
  navLabel: GUIDE_NAV.sessions,
  description:
    'How to keep track of several coding agent sessions: one task per session, a worktree each, and a clear view of which one is waiting on you.',
  summary: 'Run fewer sessions than you think, keep each one small, and never miss one that waits.',
  definition:
    'Running several coding agent sessions works when each session has one task and its own copy of the code, and when you can see at a glance which session is waiting for you. Past two or three sessions, the limit is your review time, not the agents.',
  sections: [
    {
      id: 'bottleneck',
      heading: 'The limit is your attention',
      paragraphs: [
        'Every session ends in a diff you have to read, and every question it asks needs your answer. With too many sessions open, you spend more time catching up on each one than building.',
        'Start with two or three. Add a session only when you keep up with the reviews of the ones you have.',
      ],
    },
    {
      id: 'one-task',
      heading: 'One task per session, one worktree per task',
      paragraphs: [
        'Give each session a single goal you can say in a sentence, such as retrying a failed refund in payments-api. Two goals in one session give you one diff with two sets of mistakes.',
        'Give each session its own git worktree, or two agents in one folder overwrite each other. Merge small tasks often, because a pile of old worktrees gets hard to manage.',
      ],
      links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
    },
    {
      id: 'touchpoints',
      heading: 'Step in at the plan and at the review',
      paragraphs: [
        'Read the plan before the agent writes code, then leave it alone until it has a result. Answering small questions in five sessions at once wears you out.',
        'Before you leave a session, note its goal and where it stands. Coming back, you read the note instead of the whole conversation.',
      ],
      links: [{ label: 'Multi-agent coding workflow', href: SITE.guides.workflow }],
    },
    {
      id: 'waiting',
      heading: 'See which session is waiting on you',
      paragraphs: [
        "In terminal tabs, a session that asked you a question looks the same as one that's working, and it can sit there for an hour. Name each tab after its task, and turn on the notification your agent offers when it waits for input.",
      ],
    },
    {
      id: 'cost',
      heading: 'Watch usage per session',
      paragraphs: [
        'Usage grows with every session you add, and sessions on one account share one plan. Check what each session spent, and set a limit before you leave one running.',
      ],
      links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy keeps track for you',
      paragraphs: ['Goodboy puts every session on one board, whichever agent runs it.'],
      figure: GUIDE_CAPTURES.board,
      items: [
        {
          id: 'board-lanes',
          title: 'A board with five lanes',
          paragraphs: [
            "Sessions sit in Open, Running, In review, Done and Archive, grouped by what they're doing and not by agent. Claude Code, Codex and Cursor sessions share the same lanes.",
          ],
          links: [{ label: 'Stage board', href: `${SITE.doc('board')}#stage-board` }],
        },
        {
          id: 'needs-you',
          title: 'Sessions that wait come first',
          paragraphs: [
            'A session that needs you shows at the top of Running with a yellow line, oldest first, with the question and how long it has waited. ⌥⌘↓ jumps to the next one, and while Goodboy is in the background the app icon counts them.',
          ],
          links: [
            { label: 'Needs you', href: `${SITE.doc('board')}#needs-you` },
            { label: 'Notifications', href: `${SITE.doc('switching')}#notifications` },
          ],
        },
        {
          id: 'summary',
          title: 'A summary to come back to',
          paragraphs: [
            'Each session keeps its goal, its decisions and a running summary, so you read where it stands instead of the conversation.',
          ],
          links: [{ label: 'Running summary', href: `${SITE.doc('context')}#running-summary` }],
        },
        {
          id: 'usage',
          title: 'Usage on the card',
          paragraphs: [
            'Hover a session card to see its cost. The top bar shows how much of your Claude and Codex plans is left.',
          ],
          links: [
            { label: 'Usage limits chip', href: `${SITE.doc('providers')}#usage-limits-chip` },
          ],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'How many coding agent sessions can I run at once?',
        answer:
          "Start with two or three, and add one when you're keeping up with the reviews. Past that, catching up on each session costs more than it saves.",
      },
      {
        question: 'How do I know which Claude Code session needs my input?',
        answer:
          'In terminal tabs you check each one, or rely on its notification. In Goodboy the session moves to the top of the Running lane with the question, and the app icon shows how many are waiting.',
      },
      {
        question: 'Do I need a separate worktree for every session?',
        answer:
          'Yes, if the sessions change code in the same repository. Otherwise the agents overwrite each other.',
      },
      {
        question: 'Can I see Claude Code and Codex sessions together?',
        answer:
          'Yes. In Goodboy they sit on the same board, with the sessions of every other connected agent.',
      },
    ],
  },
  cta: {
    heading: 'See every agent session in one place',
    lead: 'Install Goodboy, start a session for each goal and let the board tell you which one needs you.',
  },
  related: [SITE.guides.parallel, SITE.guides.claudeSessions, SITE.guides.worktrees],
} as const satisfies Guide;
