import { AGENT_NAMES } from '../../../lib/agentNames';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const ORCHESTRATOR_GUIDE = {
  path: SITE.guides.orchestrator,
  published: '2026-12-16',
  updated: '2026-12-16',
  title: 'Coding agent orchestrator: what it does, when you need one',
  navLabel: GUIDE_NAV.orchestrator,
  description:
    'What a coding agent orchestrator does, a small one you can write in a shell script, where that script breaks, and what to look for in a tool.',
  summary:
    'The five jobs of an orchestrator, a shell version you can run today, and where it stops.',
  definition:
    'A coding agent orchestrator takes one goal, splits it into tasks, starts a coding agent on each in its own branch, reads what comes back and decides the next step. It stops for a person where a mistake would cost the most.',
  sections: [
    {
      id: 'five-jobs',
      heading: 'The five jobs of an orchestrator',
      paragraphs: [
        'Running one agent is a conversation. Running five is a job of its own, and an orchestrator does it in five parts.',
      ],
      items: [
        {
          id: 'split',
          title: 'Split the goal',
          paragraphs: [
            'A goal becomes tasks small enough for one agent, in an order: the fix before its test, the test before the review.',
          ],
          links: [{ label: 'Multi-agent coding workflow', href: SITE.guides.workflow }],
        },
        {
          id: 'isolate',
          title: 'Keep agents apart',
          paragraphs: [
            'Each agent works on its own branch in its own folder, so two agents never edit one file at once.',
          ],
          links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
        },
        {
          id: 'route',
          title: 'Pick the model',
          paragraphs: [
            'A rename does not need the strongest model, and a plan does. Routing by task keeps a run inside your plan and your budget.',
          ],
          links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
        },
        {
          id: 'read-back',
          title: 'Read what comes back',
          paragraphs: [
            'An agent says it is done. The orchestrator checks: the tests ran, the diff matches the task, nothing else changed.',
          ],
          links: [],
        },
        {
          id: 'gate',
          title: 'Stop for you',
          paragraphs: [
            'A push, a merge or a large change waits for a person. Everything before that runs on its own.',
          ],
          links: [{ label: 'Review AI generated pull requests', href: SITE.guides.reviewPrs }],
        },
      ],
    },
    {
      id: 'shell',
      heading: 'A minimal orchestrator in a shell script',
      paragraphs: [
        'You can try the idea before you pick a tool. This script gives each task file its own worktree and runs Claude Code headless in each, all at once. It covers two of the five jobs: splitting, by hand, and keeping agents apart.',
      ],
      steps: [
        {
          text: 'Write one file per task in a tasks folder next to the repository, such as tasks/webhook-retry.md and tasks/refund-rounding.md.',
        },
        {
          text: 'From the root of payments-api, start one agent per task. A task whose worktree already exists is skipped. The -p flag runs Claude Code without a chat and prints the result. acceptEdits lets it edit files without asking, and nothing else.',
          command:
            'root=$(pwd)\nmkdir -p ../logs\nfor file in ../tasks/*.md; do\n  task=$(basename "$file" .md)\n  git worktree add -b "agent/$task" "../payments-api-$task" origin/main || continue\n  (cd "../payments-api-$task" && claude -p "$(cat "$root/$file")" --permission-mode acceptEdits > "$root/../logs/$task.log") &\ndone\nwait',
        },
        {
          text: 'Read each log, then each diff, before anything goes further. The status lists new files, which the diff leaves out.',
          command:
            'git -C ../payments-api-webhook-retry status --short\ngit -C ../payments-api-webhook-retry diff origin/main',
        },
      ],
    },
    {
      id: 'where-it-breaks',
      heading: 'Where the script breaks',
      paragraphs: [
        'The script works for two independent tasks. It breaks in the same places every homemade orchestrator does.',
      ],
      items: [
        {
          id: 'order',
          title: 'Tasks that depend on each other',
          paragraphs: [
            'The loop starts everything at once. A test written before its fix fails, and the script cannot wait for one task to feed the next.',
          ],
          links: [],
        },
        {
          id: 'blocked',
          title: 'An agent that needs to ask',
          paragraphs: [
            'A headless agent that hits a command it may not run stops or guesses. Nobody sees the question until the log is read.',
          ],
          links: [
            { label: 'A kanban board for agents', href: SITE.guides.kanban },
            { label: 'Manage coding agent sessions', href: SITE.guides.sessions },
          ],
        },
        {
          id: 'no-reader',
          title: 'Nobody reads the result',
          paragraphs: [
            'Every agent reports success. Without a step that checks the work, you read five diffs yourself, which is the job the script was meant to save.',
          ],
          links: [],
        },
        {
          id: 'spend',
          title: 'No limit on spend',
          paragraphs: [
            'A loop that retries runs until your plan runs out. The script has no budget and no stop.',
          ],
          links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
        },
      ],
    },
    {
      id: 'what-to-look-for',
      heading: 'What to look for in an orchestrator',
      paragraphs: [
        'An orchestrator worth adopting does all five jobs and shows its work: which agent does what, on which model, what it cost and why it stopped. It runs the agents you already pay for, and you can stop any of them.',
        'It also asks you less over time, not more. A tool that asks before every step is a chat window with extra steps.',
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy orchestrates coding agents',
      paragraphs: [
        'In Goodboy the orchestrator is the Lead, an agent that runs each goal. It writes a plan only for work with parts, hands each part to the narrowest role that fits, such as a Tester or a CI fixer, and reads what comes back.',
      ],
      figure: 'run',
      items: [
        {
          id: 'lead-models',
          title: 'A weight, not a model name',
          paragraphs: [
            'The Lead asks for a weight and an effort for each task, and Goodboy picks the model from the providers you turned on. When a provider hits its limit, the work moves to another.',
          ],
          links: [
            { label: 'Lead', href: `${SITE.doc('agents')}#lead` },
            {
              label: 'Provider order and weights',
              href: `${SITE.doc('providers')}#provider-order-and-weights`,
            },
          ],
        },
        {
          id: 'lead-review',
          title: 'Review where it matters',
          paragraphs: [
            'A Reviewer starts for a change past 200 lines, a change to a protected file or a force push. A smaller change finishes without one, and the Lead says what it checked.',
          ],
          links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
        },
        {
          id: 'lead-asks',
          title: 'It asks as much as you want',
          paragraphs: [
            'Your level of initiative, from 1 to 5, decides when the Lead stops for you, from asking before each agent to never asking inside the goal. Merging stays yours at every level.',
          ],
          links: [{ label: 'Level of initiative', href: `${SITE.doc('start')}#initiative` }],
        },
      ],
      links: [{ label: 'Agentic development environment', href: SITE.ade }],
    },
  ],
  faq: {
    heading: 'Questions about coding agent orchestrators',
    items: [
      {
        question: 'Is an orchestrator a coding agent?',
        answer:
          'It can be. Some are scripts or apps with fixed steps. Others are an agent that plans and starts other agents, like the Lead in Goodboy.',
      },
      {
        question: 'Do I need an orchestrator for one agent?',
        answer:
          'No. With one agent you are the orchestrator. It starts to pay off at two or three agents on one goal, or when tasks have to run in order.',
      },
      {
        question: 'Can one orchestrator run different coding agents?',
        answer: `Yes, if it starts them as programs on your machine. Goodboy runs ${AGENT_NAMES} and picks one per task.`,
      },
    ],
  },
  cta: {
    heading: 'Give the next goal to a Lead',
    lead: 'Install Goodboy, sign in to the agents you use and start a session with your goal.',
  },
  related: [
    SITE.guides.workflow,
    SITE.guides.parallel,
    SITE.guides.together,
    SITE.guides.reviewPrs,
    SITE.guides.agenticIde,
  ],
} as const satisfies Guide;
