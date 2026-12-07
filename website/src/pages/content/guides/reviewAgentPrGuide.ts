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
        "Before you read a line of code, compare the list of changed files with the goal. An agent that was asked to retry a failed refund in payments-api shouldn't touch the invoice formatter. If it did, find out why before you review the rest.",
        'Look at the size next. A diff ten times larger than you expected usually means the agent solved a wider problem than yours, or rewrote code it could have left alone.',
      ],
      links: [{ label: 'Read the code', href: `${SITE.doc('review')}#read-the-code` }],
    },
    {
      id: 'plan-and-decisions',
      heading: 'Read the plan and decisions before the diff',
      paragraphs: [
        'You supervised this agent, so you have more than the diff. You have the goal, the plan you approved and the decisions you made along the way. Read them first and review the code as a check of that plan.',
        'In Goodboy the Context tab of the session holds the goal, the decisions with the reason behind each, and the running summary. If you want a second agent to review with the same brief, Copy context gives you all three in one paste.',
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
        'These come up again and again in agent code. A quick read of the diff misses most of them, because the code looks fluent.',
      ],
      items: [
        {
          id: 'invented-calls',
          title: "A method or package that doesn't exist",
          paragraphs: [
            "The call reads naturally, and a loosened type can make it compile. Check every new import and every call into a library you didn't write against its real documentation.",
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
        "A passing check says the tests that exist passed. It says nothing about tests the agent never wrote, or checks that didn't run.",
        "Open the Checks tab and read the failing and skipped groups, not only the count. Then ask whether the agent ran its checks at all. When a Goodboy fix run couldn't, it says Checks were skipped with the reason, but other runs can stay quiet, so silence isn't proof that anything ran.",
        "Run the change yourself when it touches something a test can't see, such as a screen or a script.",
      ],
      links: [
        { label: 'Checks', href: `${SITE.doc('review')}#checks-tab` },
        { label: 'Skipped checks', href: `${SITE.doc('review')}#skipped-checks` },
      ],
    },
    {
      id: 'comments-to-commits',
      heading: 'Turn review comments into commits',
      paragraphs: [
        "Once you've left comments, someone has to apply them, and retyping each one as a prompt is slow.",
        'On the Branch page you check the comments and press Fix, and one agent works through them in its own copy of the branch. Each comment ends as a fix, a reply or a question, and you accept, edit or skip each result. Nothing leaves your machine until you push once.',
      ],
      links: [
        { label: 'Fix pull request review comments with AI', href: SITE.guides.review },
        { label: 'Resolve', href: `${SITE.doc('review')}#resolve` },
      ],
    },
    {
      id: 'checklist',
      heading: 'A one-page checklist',
      paragraphs: [
        'Work through these in order. Stop at the first one that fails, and send the pull request back.',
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
          "It's a useful first pass if the reviewer is a fresh session that hasn't seen how the code was written, ideally on a different model. It doesn't replace your read, because you hold the goal and the decisions. In Goodboy you can pin a model to the Review step.",
      },
      {
        question: 'How big should an agent pull request be?',
        answer:
          'Small enough that you can hold the goal in your head while you read it. One goal per branch is a good rule, and a worktree for each branch makes it cheap.',
      },
      {
        question: 'Who is accountable for AI-generated code?',
        answer:
          'The person who merges it. A pull request opened by an agent still needs an owner, and review is where you take on that ownership.',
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
