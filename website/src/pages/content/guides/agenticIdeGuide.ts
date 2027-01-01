import { AGENT_NAMES } from '../../../lib/agentNames';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENTIC_IDE_GUIDE = {
  path: SITE.guides.agenticIde,
  published: '2026-12-15',
  updated: '2026-12-22',
  title: 'IDE vs ADE: the difference, and where an agentic IDE fits',
  navLabel: GUIDE_NAV.agenticIde,
  description:
    'An IDE is where you write code, and an ADE is where you direct the agents that write it. See where an agentic IDE fits between them and which one you need.',
  summary: 'What separates an IDE, an agentic IDE and an ADE, and which one fits your work.',
  definition:
    'An IDE is where you write code, and an ADE is where you direct the agents that write it. ADE is short for agentic development environment: it runs several coding agents at once, each on its own branch, and you review what they change. An agentic IDE sits between the two: it is a code editor with one coding agent built in, working in the project you have open.',
  sections: [
    {
      id: 'difference',
      heading: 'What separates an IDE from an ADE',
      paragraphs: [
        'The difference is who writes the code. An IDE is built around the file in front of you: you write the code, and an assistant may suggest the next line. An ADE is built around tasks: you write a goal, an agent does the work on its own branch, and you read the result before it merges.',
        'So an IDE shows you one project in depth, and an ADE shows you where each task stands and which one needs you.',
      ],
      links: [
        {
          label: 'Compare an ADE, an IDE and a terminal agent',
          href: `${SITE.ade}#ade-compare`,
        },
        { label: 'Agentic coding glossary', href: SITE.guides.glossary },
        { label: 'Open source options', href: SITE.guides.openSource },
      ],
    },
    {
      id: 'agent-loop',
      heading: 'How an agentic IDE works',
      paragraphs: [
        'Unlike autocomplete, which offers the next line, the agent in an agentic IDE takes a whole task. A typical round has four steps.',
      ],
      items: [
        {
          id: 'loop-plan',
          title: 'It reads and plans',
          paragraphs: [
            'The agent searches the open project, reads the files the task touches and writes down the steps it means to take.',
          ],
          links: [],
        },
        {
          id: 'loop-edit',
          title: 'It edits several files',
          paragraphs: [
            'It changes every file the task needs, in your open checkout, not only the one in front of you.',
          ],
          links: [],
        },
        {
          id: 'loop-run',
          title: 'It runs commands',
          paragraphs: [
            'It runs the build, the tests or a linter, reads the output and fixes what failed, often asking you before each command.',
          ],
          links: [],
        },
        {
          id: 'loop-review',
          title: 'You keep or undo the edits',
          paragraphs: [
            'The changes show up as a diff in the editor. You accept them, reject them or ask for another pass.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'good-at',
      heading: 'What an agentic IDE is good at',
      paragraphs: [
        'It shines when you want to stay close to the code. You see each edit the moment it lands, and you can stop the agent and type the fix yourself.',
        'It suits a single task you can describe in a few sentences, such as a bug with a clear cause or a small feature in code you know. It is also a fast way to learn an unfamiliar codebase, because the agent reads it with you.',
      ],
    },
    {
      id: 'where-it-strains',
      heading: 'Where it starts to strain',
      paragraphs: [
        'The trouble starts when you want a second task running while the first one is still open.',
      ],
      items: [
        {
          id: 'one-checkout',
          title: 'One checkout for every task',
          paragraphs: [
            'The agent edits the folder you have open. A second task in the same folder writes over the first, and your own uncommitted work mixes in with both.',
          ],
          links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
        },
        {
          id: 'one-chat',
          title: 'Context that stays in one chat',
          paragraphs: [
            'What you told the agent lives in that conversation. A new chat, or another agent, starts without the goal and the decisions unless you repeat them.',
          ],
          links: [{ label: 'Why coding agents forget', href: SITE.guides.forget }],
        },
        {
          id: 'one-view',
          title: 'You watch instead of working',
          paragraphs: [
            'While the agent works, the window you need is the one it is using. Much of your time goes to watching edits land and approving commands.',
          ],
          links: [],
        },
        {
          id: 'review-as-it-lands',
          title: 'Review happens edit by edit',
          paragraphs: [
            'You judge each change as it arrives, not as a finished branch with its checks. Two tasks done this way are hard to tell apart in one diff.',
          ],
          links: [{ label: 'Review AI-generated pull requests', href: SITE.guides.reviewPrs }],
        },
      ],
    },
    {
      id: 'ade',
      heading: 'What an ADE changes',
      paragraphs: [
        'An ADE starts from the agents instead of the editor. Each task becomes a session with its own branch and its own copy of the code, so several can run at once.',
        'The goal and the decisions stay with the session and reach the next agent. You review each branch as a finished diff before anything merges, and any file opens in your editor when you want it.',
      ],
      links: [
        { label: 'What is an agentic development environment?', href: SITE.ade },
        { label: 'Run coding agents in parallel', href: SITE.guides.parallel },
      ],
    },
    {
      id: 'which-one',
      heading: 'IDE or ADE: which one fits your work',
      paragraphs: [
        'The choice depends on how many tasks you have open and how close you want to stay to each edit.',
      ],
      items: [
        {
          id: 'pick-ide',
          title: 'An agentic IDE, for one task at a time',
          paragraphs: [
            'Pick it when you work on one task and want to stay in the code, reading each edit as it happens.',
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
            'The two do not compete. The ADE runs the agents on their branches, and your editor stays open for the code you write yourself.',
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
      figure: 'fix',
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
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'What is an agentic IDE?',
        answer:
          'A code editor with a coding agent built in. The agent plans a change, edits files and runs commands in the project you have open, and you keep or undo the result.',
      },
      {
        question: 'Is an agentic IDE the same as an ADE?',
        answer:
          'The names overlap, and no standard says where one ends. An agentic IDE usually starts from the editor and one agent. An ADE starts from several agents, each on its own branch, and the review of their work.',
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
    ],
  },
  cta: {
    heading: 'Run your agents next to your editor',
    lead: 'Install Goodboy, sign in to an agent you already use and start a session for each task.',
  },
  related: [SITE.guides.parallel, SITE.guides.worktrees, SITE.guides.forget, SITE.guides.workflow],
} as const satisfies Guide;
