import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const CLAUDE_SESSIONS_GUIDE = {
  path: SITE.guides.claudeSessions,
  published: '2026-12-06',
  updated: '2026-12-12',
  title: 'How to run multiple Claude Code sessions at once',
  navLabel: GUIDE_NAV.claudeSessions,
  description:
    'Run several Claude Code sessions in parallel: a git worktree and a branch per session, the commands to start them, and what breaks after the second one.',
  summary: 'The commands to start each session in its own worktree, and what goes wrong next.',
  definition:
    'To run several Claude Code sessions at once, start each one in its own git worktree, on its own branch, in its own terminal. Running claude --worktree with a name creates the worktree and the branch in one command.',
  sections: [
    {
      id: 'one-folder',
      heading: "Why two sessions in one folder don't work",
      paragraphs: [
        "Two Claude Code sessions in the same checkout edit the same files. One session's test run reads code the other is still writing, and when both finish you can't tell whose change is whose.",
        'Your own uncommitted work mixes in too. Give each session its own folder and its own branch, and each one ends as a diff you can read on its own.',
      ],
      links: [
        { label: 'Claude Code in a window', href: SITE.guides.claudeGui },
        { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
      ],
    },
    {
      id: 'start-sessions',
      heading: 'Start each session in its own worktree',
      paragraphs: [
        'Claude Code creates the worktree for you. These steps use a repository called payments-api and two tasks: a webhook retry and a refund rounding bug.',
      ],
      steps: [
        {
          text: 'From the root of the repository, start the first session. Claude Code creates the folder .claude/worktrees/webhook-retry on a new branch called worktree-webhook-retry and starts the session inside it.',
          command: 'claude --worktree webhook-retry',
        },
        {
          text: 'Open a second terminal in the same repository and start the next task the same way. The name shows in the terminal title and in the resume list, so you can tell the sessions apart.',
          command: 'claude --worktree refund-rounding --name "refund rounding"',
        },
        {
          text: 'A fresh worktree has no git-ignored files like .env.local and no installed dependencies. Your shell stays in the repository root, so open a terminal in the worktree, copy what the task needs and install.',
          command: 'cd .claude/worktrees/webhook-retry\ncp ../../../.env.local .\npnpm install',
        },
        {
          text: 'If a task starts a dev server, give each session its own port. This works when your dev server reads PORT. Otherwise, pass the port the way your framework expects.',
          command: 'PORT=3001 pnpm dev',
        },
        {
          text: 'When you come back to a terminal, continue the last conversation in that folder, or pick one by name. Run claude --resume with no name to choose from a list.',
          command: 'claude --continue\nclaude --resume "refund rounding"',
        },
        {
          text: 'List your worktrees when you lose track. Once a branch is merged, remove its worktree and delete the branch.',
          command:
            'git worktree list\ngit worktree remove .claude/worktrees/webhook-retry\ngit branch -d worktree-webhook-retry',
        },
      ],
    },
    {
      id: 'without-flag',
      heading: 'Do the same with plain git',
      paragraphs: [
        'If you want the folders next to your checkout, create the worktree yourself and start Claude Code inside it. This works with any agent, not only Claude Code.',
      ],
      steps: [
        {
          text: 'Fetch first so origin/main is the latest main, create a worktree on a new branch from it, then start the session in it.',
          command:
            'git fetch origin\ngit worktree add -b fix/webhook-retry ../payments-api-retry origin/main\ncd ../payments-api-retry\nclaude',
        },
      ],
      links: [{ label: 'Set up a worktree by hand', href: `${SITE.guides.worktrees}#by-hand` }],
    },
    {
      id: 'what-goes-wrong',
      heading: 'What goes wrong after the second session',
      paragraphs: ['Starting the sessions is the easy part. These four problems show up next.'],
      items: [
        {
          id: 'shared-services',
          title: 'Ports and databases stay shared',
          paragraphs: [
            "A worktree keeps the files apart and nothing else. If two tasks write to the same local database, they see each other's data, so point each one at its own test data.",
          ],
          links: [],
        },
        {
          id: 'one-plan',
          title: 'One usage limit for all of them',
          paragraphs: [
            'Every session draws on the same Claude plan. More sessions reach the limit sooner, and when it runs out they all stop at once.',
          ],
          links: [
            { label: 'Claude Code limit reached: what to do', href: SITE.guides.claudeLimit },
          ],
        },
        {
          id: 'no-shared-context',
          title: "Sessions don't know about each other",
          paragraphs: [
            'A decision you make in one never reaches the next. Rules every session must follow belong in the CLAUDE.md of the repository, which each worktree reads.',
          ],
          links: [],
        },
        {
          id: 'reviews-pile-up',
          title: 'Reviews pile up',
          paragraphs: [
            'Each session ends in a diff to read, and two branches that change the same lines still conflict at merge. Start with two or three sessions, and add one only when you keep up.',
          ],
          links: [],
        },
      ],
      links: [
        { label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd },
        { label: 'Manage multiple sessions', href: SITE.guides.sessions },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'Where Goodboy takes over',
      paragraphs: [
        'Goodboy runs the Claude Code you already have, signed in with your own plan. You write the goal, it starts the agents in their own worktrees, and it tells you when one needs you.',
      ],
      figure: 'board',
      items: [
        {
          id: 'session-per-goal',
          title: 'A session for each goal',
          paragraphs: [
            'Write the goal or pick an issue and press Start. A Lead plans the run, starts the agents it needs and gives each branch its own worktree.',
          ],
          links: [
            { label: 'Start a run', href: `${SITE.doc('start')}#start-a-run` },
            { label: 'Run coding agents in parallel', href: SITE.guides.parallel },
          ],
        },
        {
          id: 'worktree-ready',
          title: 'A worktree that is ready to use',
          paragraphs: [
            'You tick the git-ignored files, like .env.local, to copy into each worktree Goodboy creates, and the install command is filled in from your lockfile. It runs only when you click Run.',
          ],
          links: [
            {
              label: 'New worktrees start usable',
              href: `${SITE.doc('workspace')}#new-worktrees-start-usable`,
            },
          ],
        },
        {
          id: 'ports',
          title: 'Ports you can see',
          paragraphs: [
            'The Monitoring panel lists every port in use and which process holds it, and warns when a port is also open in another worktree.',
          ],
          links: [{ label: 'Monitoring', href: `${SITE.doc('workspace')}#monitoring` }],
        },
        {
          id: 'needs-you',
          title: 'The session that needs you comes first',
          paragraphs: [
            'A session that waits on you moves to the top of the Running lane, with the question or the reason and how long it has waited.',
          ],
          links: [{ label: 'Needs you', href: `${SITE.doc('board')}#needs-you` }],
        },
        {
          id: 'limits',
          title: 'Your Claude limit in the top bar',
          paragraphs: [
            'The top bar shows how much of your Claude plan is left, from the 5-hour window or the week, whichever is closer to its cap. If you also connect Codex, a turn can move there when Claude runs out.',
          ],
          links: [
            { label: 'Usage limits chip', href: `${SITE.doc('providers')}#usage-limits-chip` },
            {
              label: 'Fallback when a limit is hit',
              href: `${SITE.doc('providers')}#fallback-when-a-limit-is-hit`,
            },
          ],
        },
        {
          id: 'context',
          title: 'Context that carries over',
          paragraphs: [
            'The goal, the decisions and a running summary stay with the session, so the next agent in it starts where the last one stopped.',
          ],
          links: [{ label: 'Running summary', href: `${SITE.doc('context')}#running-summary` }],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Can I run multiple Claude Code sessions at the same time?',
        answer:
          'Yes. Start each one in its own terminal with claude --worktree and a name, so each works in its own folder on its own branch.',
      },
      {
        question: 'Do multiple Claude Code sessions share one usage limit?',
        answer:
          'Yes. Every session signed in to the same account draws on the same plan, so more sessions reach the limit sooner, and all of them stop when it runs out.',
      },
      {
        question: 'Do Claude Code sessions share context with each other?',
        answer:
          'No. Each session has its own conversation. What every session must know goes in the CLAUDE.md of the repository, which each worktree reads.',
      },
      {
        question: 'Is a git worktree enough to keep sessions apart?',
        answer:
          'It keeps the files apart. Ports, databases and services stay shared, so give each session its own port and its own test data.',
      },
      {
        question: 'Should I use subagents or separate sessions?',
        answer:
          "Subagents work inside one session and report back to it. By default they share the session's folder, and a subagent gets its own worktree when you ask Claude Code for one or set isolation: worktree in the subagent's definition. Use them for parts of one task. Use separate sessions for separate tasks that end in separate pull requests.",
      },
      {
        question: 'Can I run Claude Code and Codex side by side?',
        answer:
          'Yes. In Goodboy each role can run on Claude or Codex, and each branch gets its own worktree, so a Claude Code agent and a Codex agent can work on the same repository at once.',
      },
    ],
  },
  cta: {
    heading: 'Give each Claude Code task its own session',
    lead: 'Install Goodboy, sign in with your Claude plan and start a session for each task.',
  },
  related: [
    SITE.guides.parallel,
    SITE.guides.worktrees,
    SITE.guides.sessions,
    SITE.guides.agentsMd,
  ],
} as const satisfies Guide;
