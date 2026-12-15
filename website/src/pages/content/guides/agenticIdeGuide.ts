import { AGENT_NAMES } from '../../../lib/agentNames';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENTIC_IDE_GUIDE = {
  path: SITE.guides.agenticIde,
  published: '2026-12-15',
  updated: '2026-12-15',
  title: 'Agentic IDE vs ADE: which one do you need?',
  navLabel: GUIDE_NAV.agenticIde,
  description:
    'An agentic IDE puts one coding agent inside your editor. An ADE runs several agents on their own branches. What each does and how to choose.',
  summary: 'What an agentic IDE does, where an ADE differs, and which one fits your work.',
  definition:
    'An agentic IDE is a code editor with a coding agent built in. You work in the open project while the agent plans a change, edits files and runs commands beside you. An agentic development environment (ADE) runs several agents at once, each on its own branch, while you direct them and review what they change.',
  sections: [
    {
      id: 'what-it-does',
      heading: 'What an agentic IDE does',
      paragraphs: [
        'An agentic IDE starts from the editor. Next to your files sits an agent that reads the project, plans a change, edits several files and runs your tests, then shows you the diff to keep or undo.',
        'Unlike autocomplete, the agent takes a whole task instead of the next line. You still work in one window, on one checkout, and mostly on one task at a time.',
      ],
      links: [{ label: 'What is an agentic development environment?', href: SITE.ade }],
    },
    {
      id: 'where-ade-differs',
      heading: 'Where an ADE is different',
      paragraphs: [
        'An ADE starts from the agents instead of the editor. Four things change when the agents, not the files, are at the center.',
      ],
      items: [
        {
          id: 'several-agents',
          title: 'Several agents instead of one',
          paragraphs: [
            'An agentic IDE gives you one agent in the window you are looking at. An ADE runs a session for each goal and shows every task, its stage and what waits on you in one place.',
          ],
          links: [{ label: 'Run coding agents in parallel', href: SITE.guides.parallel }],
        },
        {
          id: 'own-copy',
          title: 'A copy of the code for each agent',
          paragraphs: [
            'In an editor the agent changes your open checkout. In an ADE each branch gets its own git worktree, so two agents never write to the same files.',
          ],
          links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
        },
        {
          id: 'context',
          title: 'Context that carries to the next agent',
          paragraphs: [
            'In an editor the context lives in that chat. An ADE keeps the goal, the decisions and a summary, and hands them to the next agent, even one on another model.',
          ],
          links: [{ label: 'Context handoff between coding agents', href: SITE.guides.handoff }],
        },
        {
          id: 'review',
          title: 'Review before anything merges',
          paragraphs: [
            'An editor shows edits as they land. An ADE collects each branch as a diff with its checks and comments, and nothing reaches your main branch until you say so.',
          ],
          links: [{ label: 'Review AI-generated pull requests', href: SITE.guides.reviewPrs }],
        },
      ],
    },
    {
      id: 'which-one',
      heading: 'Which one fits your work',
      paragraphs: [
        'The choice depends on how many tasks you have open and how close you want to stay to each edit.',
      ],
      items: [
        {
          id: 'pick-ide',
          title: 'An agentic IDE, for one task at a time',
          paragraphs: [
            'Pick it when you work on one task and want to stay in the code. You read each edit as it happens and steer the agent as you go.',
          ],
          links: [],
        },
        {
          id: 'pick-ade',
          title: 'An ADE, for several tasks at once',
          paragraphs: [
            'Pick it when a bug, a feature and a review fix are all ready to start. You set the goals, the agents work on their own branches, and you review each result.',
          ],
          links: [{ label: 'A multi-agent coding workflow', href: SITE.guides.workflow }],
        },
        {
          id: 'use-both',
          title: 'Both, side by side',
          paragraphs: [
            'The two do not compete. The ADE runs the agents, and you open a file in your editor whenever you want to read or change it yourself.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'Goodboy next to your editor',
      paragraphs: [
        'Goodboy is a free ADE for macOS and Linux. It runs the coding agents you already use and leaves your editor where it is.',
      ],
      items: [
        {
          id: 'your-agents',
          title: 'The agents you already have',
          paragraphs: [
            `Goodboy runs ${AGENT_NAMES}. You sign in to each from the app and keep the plans you already pay for.`,
          ],
          links: [{ label: 'Providers', href: SITE.doc('providers') }],
        },
        {
          id: 'start-from-goal',
          title: 'A session for each goal',
          paragraphs: [
            'Write the goal or pick an issue and press Start. A Lead plans the run, starts the agents it needs and gives each branch its own worktree.',
          ],
          links: [{ label: 'Start a run', href: `${SITE.doc('start')}#start-a-run` }],
        },
        {
          id: 'open-in-editor',
          title: 'Any file opens in your editor',
          paragraphs: [
            'Open a worktree or a changed file in your own editor from Goodboy. A file path in the terminal opens at its line.',
          ],
          links: [{ label: 'Open in editor', href: `${SITE.doc('keyboard')}#open-in-editor` }],
        },
        {
          id: 'needs-you',
          title: 'The task that needs you comes first',
          paragraphs: [
            'A session that waits on you moves to the top of the Running lane, with its question and how long it has waited.',
          ],
          links: [{ label: 'Needs you', href: `${SITE.doc('board')}#needs-you` }],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'What is an agentic IDE?',
        answer:
          'A code editor with a coding agent built in. The agent plans a change, edits files and runs commands in the project you have open, and you accept or undo the result.',
      },
      {
        question: 'Is an agentic IDE the same as an ADE?',
        answer:
          'The names overlap, and some tools use both. An agentic IDE starts from the editor and one agent. An ADE starts from several agents, each on its own branch, and the review of their work.',
      },
      {
        question: 'Is Goodboy an agentic IDE?',
        answer:
          'Goodboy is an ADE. It runs your coding agents on their own branches and opens files in the editor you already use.',
      },
      {
        question: 'Can I use an agentic IDE and an ADE together?',
        answer:
          'Yes. Keep your editor for the code you write yourself, and let the ADE run agents on other branches at the same time.',
      },
      {
        question: 'Is there a free ADE?',
        answer:
          'Goodboy is free to download and needs no account. You use it with the coding agents and plans you already have.',
      },
    ],
  },
  cta: {
    heading: 'Run your agents next to your editor',
    lead: 'Install Goodboy, sign in to an agent you already use and start a session for each task.',
  },
  related: [
    SITE.guides.parallel,
    SITE.guides.worktrees,
    SITE.guides.together,
    SITE.guides.workflow,
  ],
} as const satisfies Guide;
