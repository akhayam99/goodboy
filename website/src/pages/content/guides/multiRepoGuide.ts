import { TOUR_CAPTURES } from '../../../lib/TOUR_CAPTURES';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const MULTI_REPO_GUIDE = {
  path: SITE.guides.multiRepo,
  published: '2026-11-25',
  updated: '2026-12-12',
  title: 'Make changes across several repos in one agent session',
  navLabel: GUIDE_NAV.multiRepo,
  description:
    'Change several repositories with one goal in one coding agent session: each repo gets its own branch, worktree and pull request, and merges go in order.',
  summary: 'One goal across several repos, with a branch and a pull request for each.',
  definition:
    'A multi-repo change is one goal that touches more than one repository. Each repository gets its own branch, worktree and pull request, and the pull requests merge in an order that keeps every main branch working.',
  sections: [
    {
      id: 'the-problem',
      heading: 'Why a change across repos is hard for agents',
      paragraphs: [
        'An agent usually works in the folder you started it in. A change to an API in payments-api and its caller in notify-relay then becomes two sessions that know nothing of each other.',
        'You end up carrying the decisions from one to the other by hand, and merging in the wrong order breaks the caller.',
      ],
    },
    {
      id: 'how-it-works',
      heading: 'How a multi-repo change works',
      paragraphs: [
        'Each repository keeps its own branch and its own pull request, because git and the review happen per repository. What the repositories share is the goal and the decisions.',
        'The order of the merges matters. The repository that provides a change merges before the one that uses it.',
      ],
    },
    {
      id: 'by-hand',
      heading: 'How to do it by hand',
      paragraphs: [
        'These steps use two repositories, payments-api and notify-relay, side by side.',
      ],
      steps: [
        { text: 'Write the goal and the decisions in one note that both agents read.' },
        {
          text: 'Create a worktree on a branch with the same name in each repository.',
          command:
            'git -C payments-api worktree add -b feat/refund-events ../payments-api-events origin/main\ngit -C notify-relay worktree add -b feat/refund-events ../notify-relay-events origin/main',
        },
        { text: 'Start one agent in each worktree, with the note as its first message.' },
        {
          text: 'Open a pull request in each repository and link them to each other in the description.',
        },
        { text: 'Merge the provider first, then rebase and merge the caller.' },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy runs one session across repos',
      paragraphs: [
        'In Goodboy one session works across the repositories of a workspace, with one goal and one set of decisions for all of them.',
      ],
      figure: TOUR_CAPTURES.workspace,
      items: [
        {
          id: 'which-folders',
          title: 'The goal picks the folders, or you pin them',
          paragraphs: [
            'On the New session page, Projects reads Auto picks. On start Goodboy mounts the only repository of the workspace, the repository of a linked issue and the repositories the goal names exactly. Later an agent mounts the folder it must edit.',
            'The active folder, the issue folder and up to two more start without asking, and more wait for your approval. A folder you pin always wins, and then nothing else is mounted on start.',
          ],
          links: [
            { label: 'The New session page', href: `${SITE.doc('start')}#the-new-session-page` },
            {
              label: 'Workspace with several folders',
              href: `${SITE.doc('workspace')}#workspace-with-several-folders`,
            },
          ],
        },
        {
          id: 'branch-per-repo',
          title: 'A branch and a pull request for each repo',
          paragraphs: [
            'A folder gets a branch only when an agent edits it, so reading costs nothing. The Projects card of the session lists each repository it touches, with its branch and the size of its changes.',
            'Merge, mark ready, reopen and close act on the repository of the branch on screen, never on another one. When a session has more than one repository, the push confirm names the one it pushes to.',
          ],
          links: [
            {
              label: 'Several branches per repo',
              href: `${SITE.doc('workspace')}#several-branches-per-repo`,
            },
            {
              label: 'Pull request on the Branch page',
              href: `${SITE.doc('review')}#pull-request-on-the-branch-page`,
            },
          ],
        },
        {
          id: 'merge-order',
          title: 'Merge in order',
          paragraphs: [
            "Merge in order merges approved pull requests with green checks one at a time, across repositories, a branch before the one that builds on it. It stops at the first one it can't merge and says why, and a conflict goes to the Lead. You start it, and you can stop it.",
          ],
          links: [{ label: 'Merge train', href: `${SITE.doc('board')}#merge-train` }],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Do I need a monorepo?',
        answer:
          'No. Separate repositories work as long as each gets its own branch and pull request. In Goodboy one workspace holds them and one session works across the ones its goal needs.',
      },
      {
        question: 'How many repositories can one session use?',
        answer:
          'In Goodboy the active folder, a folder linked by the issue and up to two more start without asking. More wait for your approval.',
      },
      {
        question: 'Does Goodboy merge every repository at once?',
        answer:
          'No. A run reaches at most a pull request, and merging is yours unless you turn on auto merge. Merge in order goes one pull request at a time, and only when you start it.',
      },
      {
        question: 'Can agents edit two repos at the same time?',
        answer:
          'Yes. Each repository has its own worktree, so the agents work in parallel without touching each other.',
      },
    ],
  },
  cta: {
    heading: 'Ship a change across two repos',
    lead: 'Install Goodboy, add both repositories to a workspace and start one session for the whole change.',
  },
  related: [SITE.guides.worktrees, SITE.guides.parallel, SITE.guides.glossary],
} as const satisfies Guide;
