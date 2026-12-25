import { GUIDE_CAPTURES } from '../../../lib/GUIDE_CAPTURES';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const MULTI_AGENT_WORKFLOW_GUIDE = {
  path: SITE.guides.workflow,
  published: '2026-12-04',
  updated: '2026-12-12',
  title: 'Multi-agent coding workflow: plan, build, review',
  navLabel: GUIDE_NAV.workflow,
  description:
    'A multi-agent coding workflow gives each step to its own agent: scout or plan, implement, review. How to set it up by hand and how Goodboy runs it.',
  summary: 'One agent per step: plan, build and review, each with a short brief.',
  definition:
    'A multi-agent coding workflow splits one job into steps and gives each step to its own agent: scout or plan, implement, review. Each agent starts fresh with a short brief, so the reviewer judges the change without having watched it being written.',
  sections: [
    {
      id: 'why-separate-agents',
      heading: 'Why one agent per step',
      paragraphs: [
        'A single long session carries every dead end it explored. By the time it reviews its own code, it has seen the reasoning behind each line and tends to agree with it.',
        "A fresh reviewer hasn't seen that reasoning, and the Claude Code documentation calls a second session the easiest independent reviewer you can get. Separate agents also let you match the model to the step: a light one to read the code, a strong one to plan.",
      ],
    },
    {
      id: 'the-loop',
      heading: 'The loop: plan, implement, review',
      paragraphs: [
        'Most features fit in four roles, each handing a brief to the next. Small jobs skip steps: a typo needs one agent, and a change across several folders pays back the planning.',
      ],
      items: [
        {
          id: 'loop-scout',
          title: 'Scout',
          paragraphs: ['Reads the code and hands the planner the files and facts that matter.'],
          links: [],
        },
        {
          id: 'loop-plan',
          title: 'Plan',
          paragraphs: ['Turns the findings into a spec with steps and the checks that must pass.'],
          links: [],
        },
        {
          id: 'loop-implement',
          title: 'Implement',
          paragraphs: ['Writes the change on its own branch, starting from the spec alone.'],
          links: [],
        },
        {
          id: 'loop-review',
          title: 'Review',
          paragraphs: ['Reads the diff against the spec and lists the problems it finds.'],
          links: [],
        },
      ],
    },
    {
      id: 'spec-first',
      heading: 'Spec first',
      paragraphs: [
        "Write down what done means before anyone writes code. A spec is one short file with the goal, what's out of scope, the checks that must pass and the decisions already made.",
        'The Claude Code documentation suggests letting the agent interview you until it can write the spec, then building from it in a fresh session. You point the reviewer at the same file. A page the reviewer can check line by line beats ten pages nobody reads.',
      ],
    },
    {
      id: 'pass-between-steps',
      heading: 'What to pass between steps',
      paragraphs: [
        'Pass a brief, not the chat: the goal, the decisions and what the last step found. Each agent should be able to start from the brief alone. If it needs the earlier chat to make sense, the brief is missing something.',
      ],
      links: [{ label: 'Context handoff between coding agents', href: SITE.guides.handoff }],
    },
    {
      id: 'by-hand',
      heading: 'How to wire it by hand',
      paragraphs: [
        'You need a repository and the agents you already use. You carry the messages between them yourself.',
      ],
      steps: [
        {
          text: 'Start a scout on the code. Ask for the files and facts that matter, not for changes.',
        },
        {
          text: 'Start a planner with the scout report. Ask for a spec file with the goal, the steps and the checks.',
        },
        {
          text: 'Start the implementer in a fresh session on its own branch, and give it only the spec.',
          command: 'git worktree add -b feat/refund-retry ../payments-api-refund origin/main',
        },
        {
          text: 'Start a reviewer in another fresh session. Give it the spec and the diff, and ask for problems against the spec.',
        },
        {
          text: 'Paste the findings back to the implementer. Stop after the number of rounds you chose before you started.',
        },
      ],
      links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
    },
    {
      id: 'stop-rules',
      heading: 'Stop rules',
      paragraphs: [
        'A reviewer asked to find problems always finds something, so a plan and review loop can go on forever. Cap the rounds and the spend before the first step starts.',
        "Tell the reviewer what to skip, such as style a linter already checks. Otherwise you get extra layers for cases that can't happen.",
      ],
      links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy runs it',
      paragraphs: [
        'A Goodboy workflow puts the steps in one session and carries the brief between them for you.',
      ],
      figure: GUIDE_CAPTURES.workflows,
      items: [
        {
          id: 'roles-and-workflows',
          title: 'Roles and built-in workflows',
          paragraphs: [
            'Nine roles come with the app: Scout, Debug, Plan, Implement, Review, Test, Resolve, Docs and Generalist. You start from Refactor, Plan and ship or Fix a bug, or write your own workflow. Each step takes a weight and an effort, and Goodboy records which model ran.',
          ],
          links: [
            { label: 'Workflows', href: SITE.doc('workflows') },
            { label: 'Roles', href: `${SITE.doc('agents')}#roles` },
            { label: 'Weight per step', href: `${SITE.doc('workflows')}#weight-per-step` },
          ],
        },
        {
          id: 'brief-travels',
          title: 'The brief travels with the session',
          paragraphs: [
            'Each step starts from a short brief, not from the whole previous chat. The goal, the decisions and the running summary stay with the session, and a plan goes straight to the implementer.',
          ],
          links: [{ label: 'Shared context', href: SITE.doc('context') }],
        },
        {
          id: 'initiative-and-limits',
          title: 'Initiative and limits',
          paragraphs: [
            'One initiative level from 1 to 5 sets how far a run goes on its own, from Asks often to Free to act. No level merges: a run reaches at most a pull request, and merging is yours unless you turn on auto merge. A limit on the run or the session pauses work when the spend is reached, unless it is set to Warn only.',
          ],
          links: [
            { label: 'Initiative', href: `${SITE.doc('start')}#initiative` },
            { label: 'Limit', href: `${SITE.doc('workflows')}#limit` },
          ],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Can I use Claude Code to plan and Codex to implement?',
        answer:
          'Yes. Hand the plan over as a file or a brief. In Goodboy the plan goes straight to the implementer, whichever provider runs it.',
      },
      {
        question: 'Should the reviewing agent be a different model?',
        answer:
          "It must be a fresh session at least, so it hasn't seen how the code was written. A different model adds a second view.",
      },
      {
        question: 'How many agents do I need for a feature?',
        answer:
          'Often three: one to plan, one to implement and one to review. Add a scout when the code is unfamiliar. A small fix needs one.',
      },
      {
        question: 'What is spec-driven development?',
        answer:
          'Writing a short spec before any code, then building from it and reviewing against it. The spec is the definition of done for every agent.',
      },
      {
        question: 'How do I stop a plan and review loop that never ends?',
        answer:
          'Cap the rounds and the spend before you start. In Goodboy a limit on the run pauses it, and a low initiative level asks you before it goes on.',
      },
    ],
  },
  cta: {
    heading: 'Give each step its own agent',
    lead: 'Install Goodboy, pick a workflow and run plan, build and review with a short brief between them.',
  },
  related: [
    SITE.guides.together,
    SITE.guides.handoff,
    SITE.guides.parallel,
    SITE.guides.orchestrator,
  ],
} as const satisfies Guide;
