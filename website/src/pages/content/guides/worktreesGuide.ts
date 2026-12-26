import { GUIDE_CAPTURES } from '../../../lib/GUIDE_CAPTURES';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const WORKTREES_GUIDE = {
  path: SITE.guides.worktrees,
  published: '2026-11-25',
  updated: '2026-12-12',
  title: 'How to use git worktrees with AI coding agents',
  navLabel: GUIDE_NAV.worktrees,
  description:
    'Why each coding agent needs its own git worktree, how to set one up by hand with git worktree add, and how Goodboy gives every branch its own worktree.',
  summary: 'Why each agent needs its own folder, the git commands, and how Goodboy automates them.',
  definition:
    'A git worktree is a second working folder for the same repository, checked out on its own branch. Give each coding agent its own worktree and the agents edit in parallel without overwriting each other or your checkout.',
  sections: [
    {
      id: 'why-isolation',
      heading: 'Why agents need their own folder',
      paragraphs: [
        "Two agents in one checkout write to the same files. You can't tell whose change is whose, and a test run by one agent reads files the other is still editing.",
        "Your own work gets caught in it too. Uncommitted changes in your checkout mix with the agent's edits, so you can't review the agent's work on its own.",
      ],
    },
    {
      id: 'how-it-works',
      heading: 'How a worktree keeps agents apart',
      paragraphs: [
        'A worktree has its own files, its own branch and its own uncommitted changes. It shares the history with your main checkout, so it costs the size of the files and not the size of a clone.',
        'Git checks out a branch in one worktree at a time. So each agent works on its own branch, and each branch ends as its own pull request.',
      ],
    },
    {
      id: 'by-hand',
      heading: 'Set one up by hand',
      paragraphs: ['These are the git commands, shown on a repository called payments-api.'],
      steps: [
        {
          text: 'Create a worktree on a new branch, next to your checkout.',
          command: 'git worktree add -b fix/webhook-retry ../payments-api-retry origin/main',
        },
        {
          text: "Prepare it like a fresh clone. It doesn't have your git-ignored files, such as .env.local, or your installed dependencies, so copy what the agent needs and run your install.",
        },
        {
          text: 'Start the agent inside that folder.',
          command: 'cd ../payments-api-retry',
        },
        {
          text: 'List your worktrees when you lose track.',
          command: 'git worktree list',
        },
        {
          text: 'After the branch is merged, go back to your checkout and remove the folder and the branch.',
          command:
            'cd ../payments-api\ngit worktree remove ../payments-api-retry\ngit branch -d fix/webhook-retry',
        },
      ],
    },
    {
      id: 'not-isolated',
      heading: "What a worktree doesn't isolate",
      paragraphs: [
        'A worktree isolates files and nothing else. Everything outside the folder stays shared between the agents on your computer.',
      ],
      items: [
        {
          id: 'shared-ports',
          title: 'Dev server ports',
          paragraphs: [
            "Two agents that start a dev server on the same port block each other. The second one fails, or picks a port you didn't expect.",
          ],
          links: [],
        },
        {
          id: 'shared-data',
          title: 'Databases and services',
          paragraphs: [
            'A local database, queue or cache has one copy, and two agents that write to it see each other. Give each agent its own test data when a task writes to them.',
          ],
          links: [],
        },
        {
          id: 'shared-machine',
          title: 'Your machine',
          paragraphs: [
            'Each agent uses your CPU, memory and disk. Every worktree adds the size of its files and its installed dependencies.',
          ],
          links: [],
        },
        {
          id: 'shared-merges',
          title: 'Merges',
          paragraphs: [
            'Two branches that change the same lines still conflict when they merge, even when they came from separate worktrees.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy runs the worktrees for you',
      paragraphs: [
        'Goodboy runs the steps above for every branch an agent works on, and shows what stays shared.',
      ],
      figure: GUIDE_CAPTURES.hero,
      items: [
        {
          id: 'one-per-branch',
          title: 'One worktree for each branch',
          paragraphs: [
            'Each branch gets its own worktree, so agents edit in parallel without touching your checkout. A session can work on several branches of one repository at once. The folder is named gb- and six characters, such as gb-7k2q9x, and the app shows the session and branch next to it.',
          ],
          links: [
            { label: 'Worktrees', href: `${SITE.doc('workspace')}#worktrees` },
            {
              label: 'Several branches per repo',
              href: `${SITE.doc('workspace')}#several-branches-per-repo`,
            },
          ],
        },
        {
          id: 'start-usable',
          title: 'New worktrees start usable',
          paragraphs: [
            'You tick the git-ignored files to copy into each worktree Goodboy creates, and a secret stays unticked until you choose it. The setup command is prefilled from the lockfile, such as pnpm install, and runs only when you click Run.',
          ],
          links: [
            {
              label: 'New worktrees start usable',
              href: `${SITE.doc('workspace')}#new-worktrees-start-usable`,
            },
          ],
        },
        {
          id: 'git-first',
          title: 'A repository needs a first commit',
          paragraphs: [
            'A session branches from the latest commit, so a repository with no commit holds sessions back. The board offers Make the first commit and shows what goes in before it happens.',
          ],
          links: [
            {
              label: 'Track a folder with git later',
              href: `${SITE.doc('workspace')}#track-a-folder-with-git-later`,
            },
          ],
        },
        {
          id: 'ports-in-use',
          title: 'Ports you can see',
          paragraphs: [
            'The Monitoring panel lists which ports are taken and by whom, and warns when a port is also open in another worktree.',
          ],
          links: [{ label: 'Monitoring', href: `${SITE.doc('workspace')}#monitoring` }],
        },
        {
          id: 'clean-up',
          title: 'Clean up the folders you no longer need',
          paragraphs: [
            'Storage lists the worktree folders of archived, deleted or gone sessions with their size, and marks the ones that are safe to remove. Nothing goes until you click, and Undo puts the folders back.',
          ],
          links: [
            {
              label: 'Worktrees of a project',
              href: `${SITE.doc('storage')}#worktrees-of-a-project`,
            },
            { label: 'Worktree folders', href: `${SITE.doc('storage')}#worktree-folders` },
          ],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Do I need a worktree for every agent?',
        answer:
          'For every agent that edits the same repository at the same time, yes. An agent that only reads, such as a Scout, changes nothing and needs none.',
      },
      {
        question: 'Can two worktrees use the same branch?',
        answer:
          'Not by default. Git refuses to check out one branch in two worktrees at once, which is why every agent works on its own branch.',
      },
      {
        question: 'Does a worktree copy the whole repository?',
        answer:
          'No. It adds a working folder and shares the history with the main checkout, so it costs the size of the files, not the size of a clone.',
      },
      {
        question: 'Do agents change my open checkout?',
        answer:
          'No. In a git repository each agent edits in its own worktree, so your checkout and its uncommitted changes stay as you left them.',
      },
      {
        question: 'Does Goodboy delete worktrees on its own?',
        answer:
          'No. Storage shows which folders are safe to remove and removes them only when you click.',
      },
    ],
  },
  cta: {
    heading: 'Let Goodboy run the worktrees',
    lead: 'Install it, add a repository and start a session. Each branch the agents work on gets its own worktree.',
  },
  related: [SITE.guides.parallel, SITE.guides.claudeSessions, SITE.guides.multiRepo],
} as const satisfies Guide;
