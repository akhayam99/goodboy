import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const REVIEW_AGENT_PR_GUIDE = {
  path: SITE.guides.reviewPrs,
  published: '2026-12-04',
  updated: '2026-12-04',
  title: 'How to review AI-generated pull requests: a checklist',
  navLabel: GUIDE_NAV.reviewPrs,
  description:
    'A checklist for reviewing a pull request written by a coding agent you supervised: scope, plan, failure modes, checks, and turning comments into commits.',
  summary:
    'Check scope first, read the plan, hunt the usual failures and loop comments into commits.',
  definition:
    'Reviewing an AI-generated pull request means checking the diff against the goal you gave the agent, not only reading the code. You know the plan, the decisions and the checks the agent ran, so you review the gap between what you asked for and what landed.',
  sections: [
    {
      id: 'scope',
      heading: 'Start with scope: does the diff match the goal',
      paragraphs: [
        "Before you read a line of code, compare the list of changed files with the goal. An agent that was asked to retry a failed refund in payments-api shouldn't touch the invoice formatter. When it did, find out why before you review the rest.",
        'Look at the size next. A diff ten times larger than you expected usually means the agent solved a wider problem than yours, or rewrote code it could have left alone.',
      ],
      links: [{ label: 'Read the code', href: `${SITE.doc('review')}#read-the-code` }],
    },
    {
      id: 'plan-and-decisions',
      heading: 'Read the plan and decisions before the diff',
      paragraphs: [
        'You supervised this agent, so you have more than the diff. You have the goal, the plan you approved and the decisions made along the way. Read them first and review the code as a check of that plan.',
        'In Goodboy the Context tab of the session holds the goal, the decisions with the reason behind each, and the running summary. Copy context puts them in one paste if you want a second agent to review with the same brief.',
      ],
      links: [
        { label: 'Decisions', href: `${SITE.doc('context')}#decisions` },
        { label: 'Context handoff between coding agents', href: SITE.guides.handoff },
      ],
    },
    {
      id: 'failure-modes',
      heading: 'Six failures to look for',
      paragraphs: [
        'These come up again and again in agent code, and a quick read of the diff misses most of them because the code looks fluent.',
      ],
      items: [
        {
          id: 'invented-calls',
          title: 'A method or package that does not exist',
          paragraphs: [
            'The call reads naturally, and a loosened type can make it compile. Check every new import and every call into a library you did not write against its real documentation.',
          ],
          links: [],
        },
        {
          id: 'empty-tests',
          title: 'Tests that assert nothing',
          paragraphs: [
            'A test with no assertion, or one that only checks that the function ran, passes whatever the code does. Break the code on purpose and see whether the new test fails.',
          ],
          links: [],
        },
        {
          id: 'missing-auth',
          title: 'A missing permission check',
          paragraphs: [
            'A new endpoint or action often works on the happy path and skips the check your other endpoints have. Compare each new entry point with an old one.',
          ],
          links: [],
        },
        {
          id: 'weakened-checks',
          title: 'A test or check that was loosened to pass',
          paragraphs: [
            'Read the changes to existing tests, lint config and CI files with more suspicion than the new code. A skipped test or a raised timeout turns a red build green without fixing anything.',
          ],
          links: [],
        },
        {
          id: 'scope-creep',
          title: 'Changes outside the goal',
          paragraphs: [
            'A renamed helper, a reformatted file or a bumped dependency in an otherwise small diff. Each one is harmless alone and expensive to review inside a larger pull request.',
          ],
          links: [],
        },
        {
          id: 'edge-cases',
          title: 'Edge cases that were guessed',
          paragraphs: [
            'Money, time zones, retries and empty lists are where plausible code goes wrong. Ask what happens when the webhook arrives twice, or when the amount is zero.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'green-build',
      heading: "Don't trust a green build",
      paragraphs: [
        'A passing check says the tests that exist passed. It says nothing about tests the agent never wrote, or checks that did not run.',
        'Open the Checks tab and read the failing and skipped groups, not only the count. When an agent says its own checks did not run, for example because dependencies were missing in its copy of the branch, Goodboy shows Checks were skipped with the reason, and offers to reinstall dependencies so the next run can check.',
        'Run the change yourself when it touches something a test cannot see, such as a screen or a script.',
      ],
      links: [
        { label: 'Checks', href: `${SITE.doc('review')}#checks-tab` },
        { label: 'Skipped checks', href: `${SITE.doc('review')}#skipped-checks` },
      ],
    },
    {
      id: 'small-prs',
      heading: 'Keep pull requests small with one worktree per task',
      paragraphs: [
        'A reviewable pull request is one goal. When you give two goals to one agent, you get one diff to read and two sets of mistakes to separate.',
        'Split the work across branches, each in its own worktree. In Goodboy every branch gets its own worktree and its own pull request, and one session can hold several of them, so a large task becomes several small reviews.',
      ],
      links: [
        { label: 'Worktrees', href: `${SITE.doc('workspace')}#worktrees` },
        { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
      ],
    },
    {
      id: 'comments-to-commits',
      heading: 'Turn review comments into commits',
      paragraphs: [
        'Reading is half of the job. The other half is getting your comments applied without retyping each one as a prompt.',
        'On the Branch page you check the comments and press Fix, and one agent works through them in its own copy of the branch. Each comment ends as a fix, a reply or a question, and you accept, edit or skip each result. Nothing leaves your machine until you push once.',
      ],
      links: [
        { label: 'Fix pull request review comments with AI', href: SITE.guides.review },
        { label: 'Resolve', href: `${SITE.doc('review')}#resolve` },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'Where each check lives in Goodboy',
      paragraphs: [
        'The Changes tab shows the diff against the base, unified or split, with a list of changed files that tracks what you marked Viewed. Leave a note on a line, or choose Ask agent to send the lines to an agent with your question.',
        'The Conversation tab is the pull request, with a merge box that says whether it can merge. Merge is tied to the commit you reviewed, so a branch that moved since is not merged until you look again.',
        'When a Lead runs the work, a Reviewer starts for a change past 200 lines, a change to a protected file or a force push. A smaller change finishes without one, and the Lead says what it checked.',
      ],
      links: [
        {
          label: 'Pull request on the Branch page',
          href: `${SITE.doc('review')}#pull-request-on-the-branch-page`,
        },
        {
          label: 'Merge and other actions',
          href: `${SITE.doc('review')}#merge-and-other-actions`,
        },
        { label: 'Lead', href: `${SITE.doc('agents')}#lead` },
      ],
    },
    {
      id: 'checklist',
      heading: 'A one-page checklist',
      paragraphs: [
        'Work through these in order. Stop at the first one that fails and send it back.',
      ],
      steps: [
        { text: 'The changed files match the goal, and nothing outside it moved.' },
        { text: 'The diff is about the size you expected.' },
        { text: 'It follows the plan you approved and the decisions on record.' },
        { text: 'Every new import and library call exists and does what the code assumes.' },
        { text: 'New tests fail when you break the code on purpose.' },
        { text: 'Existing tests, lint config and CI files were not loosened.' },
        { text: 'New entry points have the same permission checks as the old ones.' },
        { text: 'Checks ran, none were skipped, and the failing group is empty.' },
        { text: 'You ran what a test cannot see.' },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'How is reviewing AI code different from human code?',
        answer:
          "A person leaves traces of doubt: a TODO, an odd name, a question in the description. Agent code looks finished even where it's wrong, so you check facts, such as whether a call exists and whether a test can fail, more than style.",
      },
      {
        question: "Should I let an agent review another agent's pull request?",
        answer:
          "It's a useful first pass if the reviewer is a fresh session that has not seen how the code was written, ideally on a different model. It doesn't replace your read, because you hold the goal and the decisions. In Goodboy you can pin a model to the Review step.",
      },
      {
        question: 'How big should an agent pull request be?',
        answer:
          'Small enough that you can hold the goal in your head while you read it. One goal per branch is a good rule, and a worktree for each branch makes it cheap.',
      },
      {
        question: 'Who is accountable for AI-generated code?',
        answer:
          'The person who merges it. A pull request opened by an agent still needs an owner, and review is where you take that ownership.',
      },
      {
        question: 'Can an agent fix the comments I leave?',
        answer:
          'Yes. Check the comments on the Branch page and press Fix. The agent turns each one into a commit, a reply or a question, and you decide on each result before one push.',
      },
    ],
  },
  cta: {
    heading: 'Review the agent pull request with its plan beside it',
    lead: 'Install Goodboy, open a branch from a session and read the change against its goal and decisions.',
  },
  related: [SITE.guides.review, SITE.guides.worktrees, SITE.guides.workflow],
} as const satisfies Guide;
