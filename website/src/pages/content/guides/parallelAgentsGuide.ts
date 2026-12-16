import { GUIDE_CAPTURES } from '../../../lib/GUIDE_CAPTURES';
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
    'Parallel coding agents work on several goals at once. Each goal gets its own agent, branch and folder, and you watch all of them from one place.',
  sections: [
    {
      id: 'three-needs',
      heading: 'What parallel agents need',
      paragraphs: [
        'Most people start with several terminals, and that setup breaks in three places. The agents share one checkout, you lose track of which one is stuck, and nothing tells you when one waits on you.',
        "So parallel agents need three things: a separate folder for each agent, one view of where each task stands, and a signal when an agent can't go on.",
      ],
    },
    {
      id: 'how-many',
      heading: 'How many agents can you run at once',
      paragraphs: [
        "There's no fixed number. The limit is your machine, how clearly each task is written and how many results you can read, and the last one is usually the tightest.",
        'Start with two or three agents. Add one only when you keep up with reviewing the others.',
      ],
    },
    {
      id: 'how-to',
      heading: 'How to run coding agents in parallel',
      paragraphs: ['These steps work with any coding agent and plain git.'],
      steps: [
        {
          text: 'Write one goal for each task, in a sentence. Two goals in one agent give you one diff with two sets of mistakes.',
        },
        {
          text: 'Give each task its own branch in its own git worktree, so no two agents edit the same files.',
        },
        {
          text: 'Prepare each worktree: copy the git-ignored files the task needs, install dependencies and pick a free port.',
        },
        {
          text: 'Start one agent in each worktree. Read its plan, then leave it alone until it has a result.',
        },
        {
          text: 'Review each branch as its own pull request. Merge the smallest first, then rebase the others on top.',
        },
      ],
      links: [
        { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
        { label: 'Run multiple Claude Code sessions at once', href: SITE.guides.claudeSessions },
      ],
    },
    {
      id: 'what-breaks',
      heading: 'What breaks first when agents run in parallel',
      paragraphs: ['The problems show up in roughly this order.'],
      items: [
        {
          id: 'breaks-files',
          title: 'Shared files',
          paragraphs: [
            'Agents in one checkout overwrite each other, and a worktree for each branch fixes that. Two branches that change the same lines still conflict when they merge.',
          ],
          links: [],
        },
        {
          id: 'breaks-ports',
          title: 'Dev server ports',
          paragraphs: [
            'Two agents that start a dev server on the same port block each other. Give each task its own port.',
          ],
          links: [],
        },
        {
          id: 'breaks-data',
          title: 'Databases and services',
          paragraphs: [
            'A worktree isolates files, not your local database or services. If your tasks write to a database, point each agent at its own test data.',
          ],
          links: [],
        },
        {
          id: 'breaks-review',
          title: 'Review time',
          paragraphs: [
            'Ten finished branches are ten pull requests to read. This is the limit most people hit first.',
          ],
          links: [],
        },
        {
          id: 'breaks-cost',
          title: 'Cost',
          paragraphs: [
            'Every agent spends from your plan or your key, and the total builds quietly. Set a limit before you walk away.',
          ],
          links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
        },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy runs parallel agents',
      paragraphs: [
        'Goodboy runs the coding agents already on your computer and does the steps above for each goal.',
      ],
      figure: GUIDE_CAPTURES.agents,
      items: [
        {
          id: 'session-per-goal',
          title: 'One session for each goal',
          paragraphs: [
            'Write the goal or pick an open issue from Tasks and press Start. A Lead plans the run and starts the agents it needs, four at a time, and the rest wait under Queued. Each branch gets its own worktree, so two sessions can work on the same repository.',
          ],
          links: [
            { label: 'The New session page', href: `${SITE.doc('start')}#the-new-session-page` },
            { label: 'Lead', href: `${SITE.doc('agents')}#lead` },
          ],
        },
        {
          id: 'stage-board',
          title: 'Every session on one board',
          paragraphs: [
            "The board puts each session in a lane by stage: Open, Running, In review, Done and Archive. A session moves by itself to the lane that matches what's happening. Its card shows one signal, such as a failed check or an open question, and a line on what the agent is doing.",
          ],
          links: [
            { label: 'Stage board', href: `${SITE.doc('board')}#stage-board` },
            { label: 'Session card', href: `${SITE.doc('board')}#session-card` },
          ],
        },
        {
          id: 'cards-that-wait',
          title: 'Cards that wait on you',
          paragraphs: [
            'A session that waits on you sits at the top of the Running lane, oldest first, with the reason and how long it has waited. A click opens it at the question, the plan or the stopped run. While no Goodboy window is in front, the app icon counts them.',
          ],
          links: [
            { label: 'Needs you', href: `${SITE.doc('board')}#needs-you` },
            { label: 'Notifications', href: `${SITE.doc('switching')}#notifications` },
          ],
        },
        {
          id: 'merge-in-order',
          title: 'Merge in order',
          paragraphs: [
            "Merge in order merges approved pull requests with green checks one at a time, the smallest first and a branch before the one that builds on it. It works across sessions and repositories, and stops at the first one it can't merge and says why.",
          ],
          links: [{ label: 'Merge train', href: `${SITE.doc('board')}#merge-train` }],
        },
        {
          id: 'ports-and-limits',
          title: 'Ports and limits in view',
          paragraphs: [
            "The Monitoring panel lists which ports are taken and warns when one is open in another worktree. Each session has its own spending limit, and Pause stops the work when it's reached.",
          ],
          links: [{ label: 'Monitoring', href: `${SITE.doc('workspace')}#monitoring` }],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Can I run multiple Claude Code agents at the same time?',
        answer:
          'Yes. Start each one in its own worktree on its own branch. In Goodboy each session runs its own agent, and you can mix Claude Code with other agents in the same workspace.',
      },
      {
        question: 'Do parallel agents need separate git worktrees?',
        answer:
          'Yes, when they work in the same repository. Two agents in one checkout write to the same files.',
      },
      {
        question: 'How do I keep parallel agents from overwriting each other?',
        answer:
          'Give each agent its own branch in its own worktree, and merge the pull requests one at a time. Two branches that change the same lines still conflict at merge.',
      },
      {
        question: 'How do I see which agent needs me?',
        answer:
          'In terminals you check each one. In Goodboy the sessions that wait sit at the top of the Running lane, with the reason and the wait time.',
      },
      {
        question: 'How do I stop parallel agents from running up my bill?',
        answer:
          'Set a limit on each run or session that pauses the work when it is reached. Add a monthly cap for each provider to hear about it before you get there.',
      },
      {
        question: 'Do parallel agents share what they learn?',
        answer:
          'Agents in one Goodboy session share its goal, decisions and running summary. Another session starts with its own.',
      },
      {
        question: 'Can I mix different coding agents?',
        answer: `Yes. In Goodboy each run, role and workflow step can use its own provider and model, among ${AGENT_NAMES}.`,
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
    SITE.guides.agenticIde,
  ],
} as const satisfies Guide;
