import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const LIMITS_GUIDE = {
  path: SITE.guides.limits,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Coding agent usage limits: how each one works',
  navLabel: GUIDE_NAV.limits,
  description:
    'Claude Code, Codex, Copilot and Gemini CLI limit usage in different ways. How each limit resets, where to see yours and how to plan a week around it.',
  summary: 'How the limits of four agents reset, where to read yours and how to plan around them.',
  definition:
    'Coding agents limit you in three ways. Claude Code and Codex use windows of a few hours and of a week, Copilot gives you a monthly amount of credits, and Gemini CLI counts requests per day. A full window comes back by itself within hours or days. Monthly credits, once spent, are gone until the first of the month.',
  sections: [
    {
      id: 'compare',
      heading: 'How four agents count',
      paragraphs: [
        'Read in the official docs on January 1, 2027. The exact amounts change often and depend on your plan, so the table says where to read yours.',
      ],
      table: {
        columns: ['What is limited', 'When it comes back', 'Where to see yours'],
        rows: [
          {
            label: 'Claude Code',
            cells: [
              'A 5-hour session window and a weekly one at the same time, plus separate limits for some models',
              'At the time shown in the message',
              'Type /usage',
            ],
          },
          {
            label: 'Codex',
            cells: [
              'A 5-hour window on Plus and Standard Business, and weekly limits may apply too. Pro has no 5-hour window today',
              'At the time shown on the usage page',
              'The usage page on chatgpt.com. In the CLI, /usage shows the tokens you used, not what is left',
            ],
          },
          {
            label: 'GitHub Copilot',
            cells: [
              'Monthly AI credits, spent by tokens and by model',
              'On the first of the month at 00:00 UTC, whatever day you subscribed',
              'The Copilot usage page on GitHub, or /usage in the CLI for the session',
            ],
          },
          {
            label: 'Gemini CLI',
            cells: [
              'Requests per day and per minute, by type of sign-in',
              'Every day',
              'Type /stats model',
            ],
          },
        ],
      },
      links: [
        {
          label: 'Claude Code limits',
          href: 'https://code.claude.com/docs/en/errors#youve-hit-your-session-limit',
        },
        { label: 'Codex limits', href: 'https://learn.chatgpt.com/docs/pricing' },
        {
          label: 'Copilot credits',
          href: 'https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing',
        },
        {
          label: 'Gemini CLI quotas',
          href: 'https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/quota-and-pricing.md',
        },
      ],
    },
    {
      id: 'why-early',
      heading: 'Why you run out sooner than you expect',
      paragraphs: [],
      items: [
        {
          id: 'two-windows',
          title: 'Two windows fill at once',
          paragraphs: [
            'In Claude Code every request counts against the session and the week together. One afternoon with many agents can empty the week before the 5-hour window resets, and waiting until evening then changes nothing.',
          ],
          links: [],
        },
        {
          id: 'long-chats',
          title: 'Long chats cost more per message',
          paragraphs: [
            'The whole conversation goes back to the model with every message. The fiftieth question in a chat costs more than the same question in a new one, even with caching.',
          ],
          links: [{ label: 'When to start a fresh session', href: SITE.guides.forget }],
        },
        {
          id: 'shared-pool',
          title: 'Other tools drink from the same plan',
          paragraphs: [
            "Codex in the terminal, in the app and in the cloud share one allowance. Claude's limits cover its app and the website as well as Claude Code. A Copilot chat in the editor and a cloud agent spend the same credits.",
          ],
          links: [],
        },
        {
          id: 'model-choice',
          title: 'The model matters more than the prompt',
          paragraphs: [
            'A large model on a simple rename is the easiest waste to remove. Use the large one to plan and to review, and a smaller one for the edits in between.',
          ],
          links: [{ label: 'Set a limit on spend', href: SITE.guides.costs }],
        },
      ],
    },
    {
      id: 'plan-a-week',
      heading: 'Plan a week around them',
      paragraphs: [],
      steps: [
        {
          text: 'On Monday, write down when each weekly window resets. They rarely fall on the same day, and that difference is useful.',
        },
        {
          text: 'Put the work that needs the best model early in a window. Leave tests, docs and renames for the end of it, where a smaller model will do.',
        },
        {
          text: 'Start long unattended runs right after a reset. A run that stops at 2 am because the window ended has lost you the night.',
        },
        {
          text: 'Commit before a window ends. Uncommitted work in a stopped session is the hardest thing to pass to another agent.',
          command: 'git add -A && git commit -m "wip: export rounding, retry test still fails"',
        },
        {
          text: 'Keep a second agent signed in on a different plan. You find out that its login expired on a quiet day, not in the middle of a fix.',
        },
      ],
    },
    {
      id: 'pay-or-switch',
      heading: 'Pay for more, or switch',
      paragraphs: [
        'Claude, Codex and Copilot all let you buy usage past the plan, and the price follows tokens. That is good value for the last hour of a job and a poor deal for a whole week of work, so set a spending limit before you turn it on.',
        'Switching agents costs no money and a few minutes: the next one has to learn what the last one knew. If you do it more than once a week, make the handover a habit.',
      ],
      links: [
        { label: 'Claude Code limit reached: what to do', href: SITE.guides.claudeLimit },
        { label: 'Context handoff', href: SITE.guides.handoff },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'What Goodboy shows you',
      paragraphs: [
        'Goodboy puts a ring for each connected provider in the top bar and fills it as the plan is used. You rank the providers, and when one runs out the next turn goes to another with room. Some providers, such as Cursor and Copilot, share no usage reading, so their ring stays grey.',
      ],
      figure: 'order',
      links: [
        { label: 'Usage limits chip', href: `${SITE.doc('providers')}#usage-limits-chip` },
        { label: 'Provider order', href: `${SITE.doc('providers')}#order` },
        { label: 'What an ADE is', href: SITE.ade },
      ],
    },
  ],
  cta: {
    heading: 'See what is left on every plan',
    lead: 'Install Goodboy, connect the agents you pay for and put them in the order you prefer.',
  },
  related: [SITE.guides.claudeLimit, SITE.guides.costs, SITE.guides.together],
} as const satisfies Guide;
