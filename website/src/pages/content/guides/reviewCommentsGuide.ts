import { GUIDE_CAPTURES } from '../../../lib/GUIDE_CAPTURES';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const REVIEW_COMMENTS_GUIDE = {
  path: SITE.guides.review,
  published: '2026-11-25',
  updated: '2026-12-12',
  title: 'Fix pull request review comments with AI',
  navLabel: GUIDE_NAV.review,
  description:
    'Turn pull request review comments into commits with a coding agent: check the comments, press Fix, read each result and push once from your machine.',
  summary: 'Check the comments, press Fix, read each result and push once.',
  definition:
    'Fixing review comments with an agent means you pick the comments, an agent turns each one into a commit, a reply or a question, and you read each result before you push once.',
  sections: [
    {
      id: 'the-problem',
      heading: 'Why review comments pile up',
      paragraphs: [
        'A review of twenty comments is mostly small, mechanical work: rename this, add a test, handle the empty case. Each one still means finding the line, making the change and writing a reply.',
        'An agent can do most of that. The work that stays yours is deciding which comments to accept and reading what the agent changed.',
      ],
    },
    {
      id: 'how-it-works',
      heading: 'How an agent handles a comment',
      paragraphs: [
        'Not every comment needs code. A good agent ends each one in one of three ways: a fix as its own commit, a reply when the code is right as it is, or a question when the comment is unclear.',
        'Let the agent work in its own copy of the branch, so your checkout stays as it is. Nothing should reach the host until you have read the results and pushed.',
      ],
    },
    {
      id: 'by-hand',
      heading: 'How to do it by hand',
      paragraphs: ['This works with any coding agent and the GitHub command line.'],
      steps: [
        {
          text: 'List the review comments of the pull request, with the file and the line of each.',
          command: 'gh api repos/{owner}/{repo}/pulls/42/comments',
        },
        {
          text: 'Give the agent the comments you accept, and ask for one commit per comment, or a reply or a question when code is the wrong answer.',
        },
        { text: 'Read each commit as its own diff, and drop or edit what you disagree with.' },
        { text: 'Push once, then post the replies and resolve the threads you fixed.' },
      ],
    },
    {
      id: 'the-loop',
      heading: 'Fix review comments in Goodboy',
      paragraphs: [
        'In Goodboy the Branch page holds one branch with its pull request, review comments, changed files, commits and checks. Open it from the Projects card of a session, then open its Comments tab.',
      ],
      figure: GUIDE_CAPTURES.review,
      steps: [
        {
          text: 'Check the comments you want fixed, or use Fix comments to check every open one.',
        },
        {
          text: 'Press Fix. One agent works through them in its own copy of the branch and ends each comment with a fix, a reply or a question.',
        },
        {
          text: 'Read each result and accept, edit or skip it. Answer the questions the agent asked.',
        },
        {
          text: 'Press Push N commits in the Branch header. A preview counts the fixes, the replies and the threads to resolve, and one Push sends them to the host.',
        },
      ],
      links: [
        { label: 'Resolve', href: `${SITE.doc('review')}#resolve` },
        { label: 'Push fixes and replies', href: `${SITE.doc('review')}#push-fixes-and-replies` },
      ],
      items: [
        {
          id: 'what-you-see',
          title: 'A state for each comment',
          paragraphs: [
            'Comments sit under Needs you, Working, Done and Left open, each with its state, such as Question, Fix ready or Failed. A drawer shows the code around the line. Fix, Reply and Skip have a key each (F, R and S), and J and K move between comments.',
          ],
          links: [{ label: 'Comment states', href: `${SITE.doc('review')}#comment-states` }],
        },
        {
          id: 'many-at-once',
          title: 'Many comments at once',
          paragraphs: [
            'Use the recommended answers answers the open questions in one go, and Apply fix takes every waiting fix, with Undo right after. A comment that asks for a rework starts a run, with the goal written from the comment and up to three more open comments added.',
          ],
          links: [
            { label: 'Bulk actions', href: `${SITE.doc('review')}#bulk-actions` },
            { label: 'Run from a comment', href: `${SITE.doc('review')}#run-from-a-comment` },
          ],
        },
        {
          id: 'your-voice',
          title: 'Replies in your voice',
          paragraphs: [
            'Pick Terse, Friendly or Formal for the replies the agent drafts, or Like your replies, which learns from your last 20 review replies on GitHub.',
          ],
          links: [
            { label: 'Replies in your voice', href: `${SITE.doc('review')}#replies-in-your-voice` },
          ],
        },
        {
          id: 'tidy-and-notes',
          title: 'Tidy commits and notes before a pull request',
          paragraphs: [
            'Before reviewers see the fix commits, you can fold, squash, reword or drop them, and Undo rewrite restores the branch. The same loop works before a pull request exists: leave notes on lines or files in the Changes section and hand them to an agent.',
          ],
          links: [
            {
              label: 'Squash and fold the resolve commits',
              href: `${SITE.doc('review')}#squash-and-fold-the-resolve-commits`,
            },
            {
              label: 'Notes before a pull request',
              href: `${SITE.doc('review')}#notes-before-a-pull-request`,
            },
          ],
        },
        {
          id: 'on-your-machine',
          title: 'Fixes stay on your machine',
          paragraphs: [
            'Fixes are commits on your computer until you push, and you merge. If a check of the repository stops the push, the failure card names it, and an agent can fix what it reports without skipping it.',
          ],
          links: [],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Does it push without asking?',
        answer:
          'No. In Goodboy fixes stay on your machine until you press Push, and the push preview lists what goes out first.',
      },
      {
        question: 'Does it work on GitLab and Bitbucket?',
        answer:
          "Yes. The Branch page works the same on GitHub, GitLab and Bitbucket. Bitbucket can't resolve a thread, so a Bitbucket thread stays open.",
      },
      {
        question: 'Can the agent answer a comment without changing code?',
        answer:
          'Yes. Each comment ends in a fix, a reply or a question, and you decide on each result.',
      },
      {
        question: 'What if the branch moved while the agent worked?',
        answer:
          "You can still accept the fix. It lands on top of the latest commit, and if there's a conflict the branch goes back to its old head.",
      },
    ],
  },
  cta: {
    heading: 'Clear your next review in one pass',
    lead: 'Install Goodboy, open a branch with review comments and press Fix.',
  },
  related: [SITE.guides.reviewPrs, SITE.guides.worktrees, SITE.guides.costs, SITE.guides.glossary],
} as const satisfies Guide;
