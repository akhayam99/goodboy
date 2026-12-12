import { AGENT_NAMES } from '../../../lib/agentNames';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const PARALLEL_AGENTS_GUIDE = {
  path: SITE.guides.parallel,
  published: '2026-11-25',
  updated: '2026-12-12',
  title: 'Parallel coding agents: how to run several at once',
  navLabel: GUIDE_NAV.parallel,
  description:
    'Run multiple coding agents in parallel without collisions: a session for each goal, a git worktree for each branch, and one board for what waits on you.',
  summary: 'One session for each goal, a stage board for all of them and cards that wait on you.',
  definition:
    'Parallel coding agents work on several goals at once. Each goal gets its own agent, branch and folder, and you watch all of them on one board. Goodboy runs the coding agents already on your computer, starts a session for each goal, keeps their files apart and puts a card in front of you when an agent needs an answer.',
  sections: [
    {
      id: 'three-needs',
      heading: 'What parallel agents need',
      paragraphs: [
        'Several terminals are the usual start, and they break down in three places. The agents share one checkout, you lose track of which one is stuck, and nothing tells you when one is waiting.',
        "Parallel coding agents need a separate folder for each agent, one place that shows where each task stands, and a way to be called when an agent can't go on.",
      ],
      links: [
        { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
        { label: 'Run multiple Claude Code sessions at once', href: SITE.guides.claudeSessions },
      ],
    },
    {
      id: 'how-many',
      heading: 'How many agents can you run at once',
      paragraphs: [
        "There's no fixed number. The limit is your machine, how clearly each task is written and how many results you can read. The last one is usually the tightest. Start with two or three, and add one only when you keep up with reviewing the others.",
        'Inside one session, a Lead can hand work to any number of agents, and four of them run at once. The others wait under Queued and start by themselves when a running one ends.',
        'Separate sessions are separate goals. Each has its own limit, so more sessions mean more places to set a cap before you start.',
      ],
      links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
    },
    {
      id: 'what-breaks',
      heading: 'What breaks first when agents run in parallel',
      paragraphs: [
        "Shared files break first, and a worktree for each branch fixes that. Two branches that change the same lines still conflict when they merge. Merge in order stops at the first pull request it can't merge and says why. A conflict goes to the Lead, which resolves the rebase.",
        'Ports come next. Two agents that start a dev server on the same port block each other. The Monitoring panel lists which ports are taken and by whom, and warns when a port is also open in another worktree.',
        "A database or a service is shared too. A worktree isolates files, and Goodboy doesn't copy your database or your services. If your tasks write to a database, point each agent at its own test data.",
        'Reviewing is the next limit. Ten finished branches are ten pull requests to read. The In review lane shows them in one place, and nothing merges until you say so.',
        'Cost comes last and builds quietly. Every session has its own limit, and a limit that only warns caps nothing, so choose Pause when you walk away.',
      ],
      links: [
        { label: 'Monitoring', href: `${SITE.doc('workspace')}#monitoring` },
        { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
        { label: 'Control coding agent costs', href: SITE.guides.costs },
      ],
    },
    {
      id: 'session-per-goal',
      heading: 'Start one session for each goal',
      paragraphs: [
        'A session is one goal with its own limit and its own shared notes. Write the goal or pick an open issue from Tasks and press Start. A Lead then plans the run and starts the agents it needs.',
        'Sessions stay apart because each branch an agent works on gets its own worktree. Two sessions can work on the same repository at the same time.',
        'Sessions in the top bar lists every session, with Pinned first and then Needs you, Running, In review and Open. Type to filter, and press Enter to open one.',
      ],
      links: [
        { label: 'The New session page', href: `${SITE.doc('start')}#the-new-session-page` },
        { label: 'Sessions', href: `${SITE.doc('switching')}#sessions` },
      ],
    },
    {
      id: 'stage-board',
      heading: 'See every session on the stage board',
      paragraphs: [
        "The board puts every session of a workspace in a lane by stage: Open, Running, In review, Done and Archive. A session moves to the lane that matches what's happening in it, so you never drag a card.",
        "A card shows its title, its project and one signal, such as a failed check, an open question or its pull request. While an agent works, a line says what it's doing, in words like Running pnpm test in payments-api.",
      ],
      links: [
        { label: 'Stage board', href: `${SITE.doc('board')}#stage-board` },
        { label: 'Session card', href: `${SITE.doc('board')}#session-card` },
      ],
    },
    {
      id: 'cards-that-wait',
      heading: 'Cards that wait on you',
      paragraphs: [
        'A session that waits on you shows once, as a card at the top of the Running lane, with the oldest wait first. The card gives the reason, such as the question itself, and how long it has waited.',
        'A click opens the session at the exact point that needs you: a question on its answer, a plan on its review, a stopped or paused run on its run. A key jumps to the next session that needs you. While no Goodboy window is in front, the app icon counts the sessions that wait.',
        'A blocking question holds its step until you answer. You can answer it, send it as a message, or hand it to another agent with Let an agent decide.',
      ],
      links: [
        { label: 'Needs you', href: `${SITE.doc('board')}#needs-you` },
        { label: 'Open questions', href: `${SITE.doc('workflows')}#open-questions` },
        { label: 'Notifications', href: `${SITE.doc('switching')}#notifications` },
      ],
    },
    {
      id: 'merge-in-order',
      heading: 'Merge what finished, in order',
      paragraphs: [
        'When pull requests in the In review lane are approved with green checks, Merge in order merges them one at a time, the smallest change first and a branch before the one that builds on it. It works across sessions and repositories.',
        "The train stops at the first pull request it can't merge and says why. Nothing merges until you start it.",
      ],
      links: [{ label: 'Merge train', href: `${SITE.doc('board')}#merge-train` }],
    },
    {
      id: 'keep-it-bounded',
      heading: 'Keep many agents bounded',
      paragraphs: [
        "Every session has its own limit, so ten sessions don't mean one unbounded bill. Set the limit before you start and read the spend while the agents run.",
      ],
      links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Can I run multiple Claude Code agents at the same time?',
        answer:
          'Yes. Start a session for each goal and each one runs its own Claude Code agent on its own branch. You can mix in Codex, Cursor, Gemini or Copilot in the same workspace.',
      },
      {
        question: 'Do parallel agents need separate git worktrees?',
        answer:
          "Yes, when they work in the same repository. Two agents in one checkout write to the same files. Goodboy gives each branch its own worktree, so you don't have to set them up.",
      },
      {
        question: 'How do I keep parallel agents from overwriting each other?',
        answer:
          'Give each agent its own branch in its own worktree, and merge the pull requests in order. Two branches that change the same lines still conflict at merge, and Merge in order stops there and says why.',
      },
      {
        question: 'How do I see which agent needs me?',
        answer:
          'The Needs you row on the board lists every session that waits, with the reason and the wait time. A click opens the session where the answer goes.',
      },
      {
        question: 'How do I stop parallel agents from running up my bill?',
        answer:
          'Set a limit on each run or session and choose Pause, so the work stops at the limit. Add a monthly cap for each provider to hear about it before you reach it.',
      },
      {
        question: 'Do parallel agents share what they learn?',
        answer:
          'Agents in one session share its goal, decisions and running summary. Another session starts with its own.',
      },
      {
        question: 'Can I mix different coding agents?',
        answer: `Yes. Each run, role and workflow step can use its own provider and model, among ${AGENT_NAMES}.`,
      },
    ],
  },
  cta: {
    heading: 'Run your next two tasks side by side',
    lead: 'Install Goodboy, sign in to an agent you already use and start a session for each task.',
  },
  related: [
    SITE.guides.claudeSessions,
    SITE.guides.sessions,
    SITE.guides.worktrees,
    SITE.guides.together,
  ],
} as const satisfies Guide;
