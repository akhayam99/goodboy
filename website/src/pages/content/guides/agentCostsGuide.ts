import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENT_COSTS_GUIDE = {
  path: SITE.guides.costs,
  published: '2026-11-25',
  updated: '2026-12-04',
  title: 'How to control the cost of coding agents',
  navLabel: GUIDE_NAV.costs,
  description:
    'Keep coding agent spend under control with a limit on each run and session, a choice between pausing and warning, and a monthly cap on each provider.',
  summary: 'Limits on runs and sessions, pause or warn, and a monthly cap for each provider.',
  definition:
    'To control what coding agents cost, put a limit on every run and session, a monthly cap on every provider, and watch the spend while the agents work. Goodboy pauses a run at its limit or only warns, as you choose, and warns before a provider reaches its cap.',
  sections: [
    {
      id: 'three-levels',
      heading: 'Three places to set a limit',
      paragraphs: [
        'You can cap spend in three places: one limit for a run, one for a session and one for each provider each month.',
        'The smallest limit pauses the Lead. If a session limit is lower than the Lead limit, it lowers the Lead limit, and the chip says which one wins.',
      ],
    },
    {
      id: 'run-limit',
      heading: 'Set a limit on a run',
      paragraphs: [
        'The start form of a Lead or a preset run has a Limit chip, and One agent has none. Its popover offers $5, $10 and $25 beside the default, plus Other amount and No limit. The run gets exactly the amount the chip shows, and No limit means no limit, even when the workspace has a default.',
        'You set the default for every new run once per workspace, on the Every run tab of Workflows. A running conversation shows its limit under the title, and you can raise, change or remove it there, with Undo.',
        'When a Lead reaches its limit, it stops with The run reached its limit and offers Raise limit.',
      ],
      links: [
        { label: 'One start form', href: `${SITE.doc('start')}#one-start-form` },
        { label: 'Every run', href: `${SITE.doc('workflows')}#every-run` },
        { label: 'Limit', href: `${SITE.doc('workflows')}#limit` },
        { label: 'Lead', href: `${SITE.doc('agents')}#lead` },
      ],
    },
    {
      id: 'pause-or-warn',
      heading: 'Pause or warn',
      paragraphs: [
        'A limit does one of two things, and you choose which. Pause runs stops the run at the limit. Warn only keeps the run going and tells you.',
        'Only a limit that pauses caps a Lead run of the session. A limit that only warns caps nothing, so choose it on purpose.',
        'You can enter cents, such as 2.50.',
      ],
      links: [{ label: 'Limit', href: `${SITE.doc('workflows')}#limit` }],
    },
    {
      id: 'monthly-cap',
      heading: 'Cap each provider for the month',
      paragraphs: [
        'In Spend, open a provider and enter a monthly cap and the share of it where Goodboy warns you. Past that share, the next turn goes to another provider with room. Spend that reaches the cap counts as over it.',
        'The month follows your local calendar. A session limit and a workflow limit trip at the same point, and the session warns at 80 percent.',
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
      heading: 'See the spend while it happens',
      paragraphs: [
        'The cost in the top bar opens Spend. There, Impact shows what Goodboy got done and what it cost over 7 days, 30 days or all time. Agents shows which roles did the work, on which models and at which effort.',
        'A chip in the top bar shows how much of your Claude and Codex plans is left, as the tighter of the 5-hour window and the week. Copilot bills in premium requests, so its turns show that count instead of a cost.',
        'The cost on screen is an estimate. Goodboy works it out on your machine from provider prices.',
      ],
      links: [
        { label: 'Impact', href: `${SITE.doc('providers')}#impact` },
        {
          label: 'Usage limits chip',
          href: `${SITE.doc('providers')}#usage-limits-chip`,
        },
      ],
    },
    {
      id: 'monthly-cap-runaway',
      heading: "Why a monthly cap doesn't stop a runaway session",
      paragraphs: [
        "A monthly cap is a total. It counts spend after it happens, so one session that loops can use a large part of the month before the cap warns you. A cap on a provider also can't tell one runaway from many fine sessions on the same account.",
        "In Goodboy the monthly cap warns you at the share you set, and past that share the next turn goes to another provider with room. It guards the month, but it doesn't stop a single run.",
        'To stop a run, set the limit on the run or the session to Pause runs. A limit that only warns keeps the run going and caps nothing. A workspace that never set a limit starts every new Lead or preset run on $5 and pauses there. One agent starts with no limit, so set one yourself or use a Lead before you leave.',
      ],
      links: [
        { label: 'Limit', href: `${SITE.doc('workflows')}#limit` },
        {
          label: 'Monthly cap and budget alert',
          href: `${SITE.doc('providers')}#monthly-cap-and-budget-alert`,
        },
      ],
    },
    {
      id: 'runaways',
      heading: 'Catch a run that goes in circles',
      paragraphs: [
        'A few health checks stop a Lead, and each one says why on the page. One of them stops the Lead when agents come back to it six times in 30 minutes with no limit set.',
      ],
      links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'How do I stop a coding agent that loops overnight?',
        answer:
          'Before you leave, set a limit on the run and choose Pause runs, so the run stops at the limit. A run that stops at its limit offers Raise limit. With no limit, a Lead stops when agents come back to it six times in 30 minutes, and that stop offers Retry. Either way the session shows Needs you in the morning.',
      },
      {
        question: 'What happens when a run reaches its limit?',
        answer:
          'With Pause runs the run stops and offers Raise limit. With Warn only the run keeps going and you get a warning.',
      },
      {
        question: 'Does Goodboy bill me for the agents?',
        answer:
          'No. Goodboy runs the agents you already pay for, so the bill stays with each provider. The limits and caps here are yours, set inside Goodboy.',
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
