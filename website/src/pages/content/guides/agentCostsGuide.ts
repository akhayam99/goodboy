import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENT_COSTS_GUIDE = {
  path: SITE.guides.costs,
  published: '2026-11-25',
  updated: '2026-12-12',
  title: 'How to control the cost of coding agents',
  navLabel: GUIDE_NAV.costs,
  description:
    'Keep coding agent spend under control with a limit on each run and session, a choice between pausing and warning, and a monthly cap on each provider.',
  summary: 'Limits on runs and sessions, pause or warn, and a monthly cap for each provider.',
  definition:
    'To control what coding agents cost, put a limit on every run and session, a monthly cap on every provider, and watch the spend while the agents work.',
  sections: [
    {
      id: 'why-costs-run',
      heading: 'Why agent costs get away from you',
      paragraphs: [
        'An agent spends with every turn, and it keeps going while you sleep. One that loops on a failing test keeps spending until something stops it.',
        'Running several agents at once multiplies this. The bill grows quietly, and you usually see it only at the end of the month.',
      ],
      links: [
        { label: 'Multi-agent coding workflow', href: SITE.guides.workflow },
        { label: 'When the plan runs out instead', href: SITE.guides.limits },
      ],
    },
    {
      id: 'three-levels',
      heading: 'Three places to set a limit',
      paragraphs: ['Each level catches a different problem, so use all three.'],
      items: [
        {
          id: 'level-run',
          title: 'A limit on each run',
          paragraphs: [
            'It stops one task that goes wrong. This is the limit that protects you overnight.',
          ],
          links: [],
        },
        {
          id: 'level-session',
          title: 'A limit on each session',
          paragraphs: ['It caps everything spent on one goal, across all the runs it takes.'],
          links: [],
        },
        {
          id: 'level-month',
          title: 'A monthly cap on each provider',
          paragraphs: [
            'It guards the total on one account. It warns you before the month runs out, but it is too coarse to stop a single run.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'pause-or-warn',
      heading: 'Pause or warn',
      paragraphs: [
        'A limit does one of two things when it is reached. It pauses the work, or it only warns you and lets the work go on.',
        "A limit that only warns caps nothing. Use it on purpose, for work you're watching, and choose pause for anything you leave alone.",
      ],
    },
    {
      id: 'monthly-cap-runaway',
      heading: "Why a monthly cap doesn't stop a runaway session",
      paragraphs: [
        'A monthly cap is a total that counts spend after it happens. One session that loops can use a large part of the month before the cap warns you.',
        "A cap on a provider also can't tell one runaway from many healthy sessions on the same account. To stop a run, put a limit that pauses on the run itself.",
      ],
    },
    {
      id: 'before-you-leave',
      heading: 'Before you leave agents running',
      paragraphs: ['Run through this list with any agent and any provider.'],
      steps: [
        { text: 'Set a limit on each run that pauses the work when it is reached.' },
        { text: 'Set a limit on the session if the goal will take several runs.' },
        { text: 'Check that each provider has a monthly cap with a warning below it.' },
        {
          text: 'Look at the spend so far. If one run already spent more than the task is worth, stop it now.',
        },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy keeps the spend bounded',
      paragraphs: [
        'Goodboy runs the agents you already pay for, so the bill stays with each provider. The limits below are yours, set inside the app.',
      ],
      figure: 'spend',
      items: [
        {
          id: 'run-limit',
          title: 'A Limit chip on every run',
          paragraphs: [
            'The start form of a Lead or a preset run has a Limit chip with $5, $10 and $25 beside the default, plus Other amount and No limit. The run gets exactly the amount the chip shows. A workspace that never set a default starts every run on $5 and pauses there.',
            'You set the default once per workspace in Workflows › Every run. A running conversation shows its limit under the title, where you can raise, change or remove it, with Undo.',
          ],
          links: [
            { label: 'One start form', href: `${SITE.doc('start')}#one-start-form` },
            { label: 'Run defaults', href: `${SITE.doc('workflows')}#run-defaults` },
            { label: 'Limit', href: `${SITE.doc('workflows')}#limit` },
          ],
        },
        {
          id: 'pause-runs',
          title: 'Pause runs or Warn only',
          paragraphs: [
            'A run pauses at its limit and offers Raise limit. On the limit of a session you choose: Pause runs, or Warn only, which keeps going and tells you. The smallest limit wins: a session limit below the Lead limit lowers it, and the chip says which one applies.',
          ],
          links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
        },
        {
          id: 'monthly-cap',
          title: 'A monthly cap with a fallback',
          paragraphs: [
            'In Spend, open a provider and enter a monthly cap and the share of it where you want a warning. Past that share, the next turn goes to another provider with room. The month follows your local calendar.',
          ],
          links: [
            {
              label: 'Monthly cap and budget alert',
              href: `${SITE.doc('providers')}#monthly-cap-and-budget-alert`,
            },
            {
              label: 'Fallback when a limit is hit',
              href: `${SITE.doc('providers')}#fallback-when-a-limit-is-hit`,
            },
          ],
        },
        {
          id: 'see-spend',
          title: 'The spend while it happens',
          paragraphs: [
            'The cost in the top bar opens Spend. Impact shows what got done and what it cost, and Agents shows which roles did the work on which models. A chip shows how much of your Claude and Codex plans is left, and Copilot turns show premium requests instead of a cost.',
            'Every cost is an estimate, worked out on your machine from provider prices.',
          ],
          links: [
            { label: 'Impact', href: `${SITE.doc('providers')}#impact` },
            { label: 'Usage limits chip', href: `${SITE.doc('providers')}#usage-limits-chip` },
          ],
        },
        {
          id: 'runaways',
          title: 'A stop for runs that go in circles',
          paragraphs: [
            'A few health checks stop a Lead and say why on the page. One stops it when agents come back to it six times in 30 minutes with no limit set.',
          ],
          links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'How do I stop a coding agent that loops overnight?',
        answer:
          'Set a limit on the run that pauses it before you leave. In Goodboy a paused run offers Raise limit, and the session shows Needs you in the morning.',
      },
      {
        question: 'What happens when a run reaches its limit?',
        answer:
          'It pauses and offers Raise limit. A session limit can also only warn you: the work keeps going and you get a warning.',
      },
      {
        question: 'Does Goodboy bill me for the agents?',
        answer:
          'No. Goodboy runs the agents you already pay for, so the bill stays with each provider.',
      },
      {
        question: 'Is the cost on screen exact?',
        answer:
          "No, it's an estimate. Goodboy works it out for every turn on your machine from provider prices.",
      },
      {
        question: 'Can I run without a limit?',
        answer:
          'Yes. Choose No limit in the Limit chip and the run starts with none, even when the workspace has a default.',
      },
    ],
  },
  cta: {
    heading: 'Set a limit before the next run',
    lead: 'Install Goodboy, open Workflows then Every run, and choose the limit new runs start from.',
  },
  related: [SITE.guides.parallel, SITE.guides.together, SITE.guides.glossary],
} as const satisfies Guide;
