import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const REVIEW_AGENT_PR_GUIDE = {
  path: SITE.guides.reviewPrs,
  published: '2026-12-04',
  updated: '2026-12-16',
  title: 'How to review AI-generated pull requests with agents',
  navLabel: GUIDE_NAV.reviewPrs,
  description:
    'Review a pull request written by a coding agent: a second agent does the first pass, then you check scope, plan, six failure modes and the checks.',
  summary:
    'Let a second agent do the first pass, then check scope, plan, the usual failures and the checks yourself.',
  definition:
    'Reviewing an AI-generated pull request means checking the diff against the goal you gave the agent, not only reading the code. A second agent can do the first pass and find what a machine can prove, such as a call that does not exist. You review the gap between what you asked for and what landed.',
  sections: [
    {
      id: 'scope',
      heading: 'Start with scope: does the diff match the goal',
      paragraphs: [
        "Before you read a line of code, compare the list of changed files with the goal. An agent that was asked to retry a failed refund in payments-api shouldn't touch the invoice formatter. If it did, find out why before you review the rest.",
        'Look at the size next. A diff ten times larger than you expected usually means the agent solved a wider problem than yours, or rewrote code it could have left alone.',
      ],
      links: [
        { label: 'Read the code', href: `${SITE.doc('review')}#read-the-code` },
        { label: 'Give each agent one goal', href: SITE.guides.parallel },
      ],
    },
    {
      id: 'plan-and-decisions',
      heading: 'Read the plan and decisions before the diff',
      paragraphs: [
        'You supervised this agent, so you have more than the diff: the goal, the plan you approved and the decisions you made along the way. Read them first, then review the code as a check of that plan.',
      ],
    },
    {
      id: 'agent-first-pass',
      heading: 'Let a second agent do the first pass',
      paragraphs: [
        "An agent is a good first reviewer of another agent's pull request on three conditions: it is a fresh session that never saw the code being written, it has the same brief the author had, and ideally it runs on a different model. A reviewer that shares the author's history shares its blind spots.",
        'Ask for findings, not opinions. Each finding names a file and a line, says what breaks and says how to prove it: a failing test, a command or an input. Drop the findings that come without proof, and drop style notes your linter already covers.',
        'The first pass is good at facts it can check: a call that does not exist, a test that cannot fail, an endpoint without the permission check the others have. It is weak at the question only you can answer, which is whether this is the change you wanted.',
      ],
      steps: [
        {
          text: 'Save the diff of the pull request to a file.',
          command: 'gh pr diff 42 > pr-42.diff',
        },
        {
          text: 'Open a new session, on a different model if you can, and give it the goal, the plan you approved and the diff. Leave out the transcript of the session that wrote the code.',
        },
        {
          text: 'Ask for findings only: file, line, what breaks and how to prove it.',
        },
        {
          text: 'Check each finding yourself by running the test or the command it gives. Keep the ones that hold and send them back to the author agent.',
        },
        {
          text: 'Then work through the checklist below. The agent pass makes your review shorter. It does not replace it.',
        },
      ],
    },
    {
      id: 'failure-modes',
      heading: 'Six failures to look for',
      paragraphs: [
        'These come up again and again in agent code. A quick read misses most of them, because the code looks fluent.',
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
            'Look for a renamed helper, a reformatted file or a bumped dependency in an otherwise small diff. Each is harmless alone and expensive to review inside a larger pull request.',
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
        "Read the failing and skipped groups, not only the count, and ask whether the agent ran its checks at all. Silence isn't proof that anything ran. Run the change yourself when it touches something a test can't see, such as a screen or a script.",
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
        { text: "Existing tests, lint config and CI files weren't loosened." },
        { text: 'New entry points have the same permission checks as the old ones.' },
        { text: 'Checks ran, none were skipped, and the failing group is empty.' },
        { text: "You ran what a test can't see." },
      ],
    },
    {
      id: 'comments-to-commits',
      heading: 'Review with Goodboy and turn comments into commits',
      paragraphs: [
        'The Context tab of a Goodboy session holds the goal, each decision with its reason and the running summary. Copy context hands all three to a second agent that reviews with the same brief.',
        'On the Branch page, the Checks tab shows the failing and skipped groups, and a fix run that skipped its checks says so with the reason.',
        'Once you leave comments, check them and press Fix. One agent works through them in its own copy of the branch and ends each with a fix, a reply or a question. You accept, edit or skip each result, and nothing leaves your machine until you push.',
      ],
      figure: 'fix',
      links: [
        { label: 'Decisions', href: `${SITE.doc('context')}#decisions` },
        { label: 'Checks', href: `${SITE.doc('review')}#checks-tab` },
        { label: 'Skipped checks', href: `${SITE.doc('review')}#skipped-checks` },
        { label: 'Fix pull request review comments with AI', href: SITE.guides.review },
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
          "Yes, as the first pass. Use a fresh session that hasn't seen how the code was written, give it the goal and the plan, and ask for findings it can prove. It doesn't replace your read, because you hold the goal and the decisions.",
      },
      {
        question: 'What should I tell the reviewing agent?',
        answer:
          'The goal, the plan you approved and the diff, and nothing about how the author got there. Ask for a list of findings, each with a file, a line, what breaks and a way to prove it, and tell it to skip style.',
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
