import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const MULTI_AGENT_WORKFLOW_GUIDE = {
  path: SITE.guides.workflow,
  published: '2026-12-04',
  updated: '2026-12-04',
  title: 'Multi-agent coding workflow: plan, build, review',
  navLabel: GUIDE_NAV.workflow,
  description:
    'A multi-agent coding workflow gives each step to its own agent: scout or plan, implement, review. How to set it up by hand and how Goodboy runs it.',
  summary: 'One agent per step: plan, build and review, each with a short brief.',
  definition:
    'A multi-agent coding workflow splits one job into steps and gives each step to its own agent: scout or plan, implement, review. Each agent starts fresh with a short brief, so the reviewer judges the change without having watched it being written.',
  sections: [
    {
      id: 'the-loop',
      heading: 'The loop: plan, implement, review',
      paragraphs: [
        'Three steps cover most features. A scout reads the code and reports what it found. A planner turns that into steps. An implementer writes the change, and a reviewer reads the result against the plan.',
        'Small jobs skip steps. A typo needs one agent. A change across several folders pays back the planning step.',
      ],
    },
    {
      id: 'why-separate-agents',
      heading: 'Why one agent per step',
      paragraphs: [
        'A single long session carries every dead end it explored. By the time it reviews its own code, it has seen the reasoning behind each line and tends to agree with it.',
        "The Claude Code documentation makes the same point: a fresh reviewer helps because it hasn't seen your reasoning, and a second session is the easiest independent reviewer you can get. Subagents also work in their own context window, and the main conversation gets a summary back.",
        'Separate agents also let you match the model to the step. A light model can read the code as a scout while a stronger one plans.',
      ],
    },
    {
      id: 'spec-first',
      heading: 'Spec first',
      paragraphs: [
        "Write down what done means before anyone writes code. A spec is one short file. It holds the goal, what's out of scope, the checks that must pass and the decisions already made.",
        'The Claude Code documentation suggests the same order. Have the agent interview you until it can write the spec to a file. Then start a fresh session to build from it, so the build begins with a clean context and a written definition of done. You point the reviewer at the same file.',
        'Keep the spec short. A page the reviewer can check line by line is worth more than ten pages nobody reads.',
      ],
    },
    {
      id: 'pass-between-steps',
      heading: 'What to pass between steps',
      paragraphs: [
        'Pass a brief, not the chat. The brief has the goal, the decisions and what the last step found. The scout hands the planner the files and facts. The planner hands the implementer the steps and the checks. The implementer hands the reviewer the diff and the spec.',
        'Each agent should be able to start from the brief alone. If it needs the earlier chat to make sense, the brief is missing something.',
      ],
      links: [{ label: 'Context handoff between coding agents', href: SITE.guides.handoff }],
    },
    {
      id: 'by-hand',
      heading: 'How to wire it by hand',
      paragraphs: [
        'You need nothing but a repository and the agents you already use. The cost is that you carry the messages yourself.',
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
          text: 'Paste the findings back to the implementer. Stop after a number of rounds you chose before you started.',
        },
      ],
      links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
    },
    {
      id: 'stop-rules',
      heading: 'Stop rules',
      paragraphs: [
        'A plan and review loop can go on forever, because a reviewer asked to find problems will always find something. Set a cap on the rounds and a cap on the spend before the first step starts.',
        "Tell the reviewer what to skip, such as style a linter already checks. Otherwise you end up with extra layers for cases that can't happen.",
      ],
      links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy runs it',
      paragraphs: [
        'A Goodboy workflow puts several agents in one session, each step with its own role, model and effort. Nine roles come with the app: Scout, Debug, Plan, Implement, Review, Test, Resolve, Docs and Generalist. It also ships built-in steps (Scout, Investigate, Plan, Implement, Test, Review and Update docs) and built-in workflows (Refactor, Plan and ship, and Fix a bug).',
        'Each step starts from a short brief, not from the whole previous chat. The goal, the decisions and the running summary travel with the session, and a plan goes straight to the implementer.',
        'One Initiative level from 1 to 5 sets how far a run goes on its own, from Asks often to Free to act. A limit on the run, the session or the month caps what it can spend. Pin a model gives one step its own provider, model and effort. While a run is going, the board shows the session in its lane.',
      ],
      links: [
        { label: 'Workflows', href: SITE.doc('workflows') },
        { label: 'Roles', href: `${SITE.doc('agents')}#roles` },
        { label: 'Initiative', href: `${SITE.doc('workflows')}#initiative` },
        { label: 'Model per step', href: `${SITE.doc('workflows')}#model-per-step` },
        { label: 'Use several coding agents together', href: SITE.guides.together },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Can I use Claude Code to plan and Codex to implement?',
        answer:
          'Yes. Hand the plan over as a file or a brief. In Goodboy you pick the agent and model for each role or step, and the plan goes straight to the implementer.',
      },
      {
        question: 'Should the reviewing agent be a different model?',
        answer:
          "It must be a fresh session at least, so it hasn't seen how the code was written. A different model adds a second view, and Goodboy lets you pin one to the Review step.",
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
          'Set a cap on rounds and on spend before you start. In Goodboy, a limit on the run pauses it, and a stop level can ask you after the plan.',
      },
    ],
  },
  cta: {
    heading: 'Give each step its own agent',
    lead: 'Install Goodboy, pick a workflow and run plan, build and review with a short brief between them.',
  },
  related: [SITE.guides.together, SITE.guides.handoff, SITE.guides.parallel],
} as const satisfies Guide;
