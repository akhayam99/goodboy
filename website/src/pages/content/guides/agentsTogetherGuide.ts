import { AGENT_NAMES } from '../../../lib/agentNames';
import { LEAD_AGENT_NAMES } from '../../../lib/leadAgentNames';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENTS_TOGETHER_GUIDE = {
  path: SITE.guides.together,
  published: '2026-11-25',
  updated: '2026-12-04',
  title: 'Use Claude Code, Codex and other agents together',
  navLabel: GUIDE_NAV.together,
  description: `Use ${LEAD_AGENT_NAMES} in one workspace and pick the agent for each step.`,
  summary: 'Sign in to each agent from the app, keep your plans and choose who does each step.',
  definition: `You can use ${AGENT_NAMES} in one workspace. Goodboy runs the agents already installed on your computer. You sign in to each one from the app and keep the plans you already pay for. You choose which agent and model handles each role or step.`,
  sections: [
    {
      id: 'sign-in',
      heading: 'Connect the agents you have',
      paragraphs: [
        "Setup opens on your agents. Each command line agent has a row that tells you where its command line tool stands. It reads Ready with its version and account, Not signed in with Sign in, Not installed with the exact command to install it, Can't start with the output of the tool and Check again, or Update needed.",
        'One ready agent is enough to start. Rows check again when you come back to the window. A provider billed by API key sits behind Use an API key instead, and your keys stay in your system password store.',
        'Each provider has its own page in Accounts. It shows the usage first, then the models, your account and what works with it.',
      ],
      links: [
        { label: 'Your agents', href: `${SITE.doc('setup')}#your-agents` },
        { label: 'One page per provider', href: `${SITE.doc('setup')}#one-page-per-provider` },
        { label: 'Providers', href: SITE.doc('providers') },
      ],
    },
    {
      id: 'keep-your-plans',
      heading: 'Keep the plans you already pay for',
      paragraphs: [
        'Goodboy runs the agents you already pay for. A chip in the top bar shows how much of your Claude and Codex plans is left, and Copilot turns show their count of premium requests instead of a cost.',
      ],
      links: [{ label: 'Usage limits chip', href: `${SITE.doc('providers')}#usage-limits-chip` }],
    },
    {
      id: 'who-does-what',
      heading: 'Choose who does what',
      paragraphs: [
        "Nine roles come with the app: Scout, Debug, Plan, Implement, Review, Test, Resolve, Docs and Generalist. A role sets the agent's instructions, its default model and what it hands back.",
        'A workflow step follows its role by default, and Pin a model gives it its own provider, model and effort. A light model can read the code as a Scout while a strong one plans. Goodboy records what actually ran.',
        'The model picker starts with Auto and what it resolves to now. Below that you choose the provider, the model family, the version and the effort.',
      ],
      links: [
        { label: 'Roles', href: `${SITE.doc('agents')}#roles` },
        { label: 'Model per step', href: `${SITE.doc('workflows')}#model-per-step` },
        { label: 'Model picker', href: `${SITE.doc('providers')}#model-picker` },
        { label: 'Multi-agent coding workflow', href: SITE.guides.workflow },
      ],
    },
    {
      id: 'plan-build-review',
      heading: 'Who plans, who builds, who reviews',
      paragraphs: [
        'A common split uses three roles. Plan writes the steps, Implement writes the code and Review reads the result. Goodboy has all three, plus Scout, Debug, Test, Resolve, Docs and Generalist.',
        'Each role can run on a different agent. Claude Code can plan, Codex can implement and a third agent can review, and each step starts from the same goal, decisions and summary.',
        'One limit applies. The agents a Lead starts to write code run on every provider that can be confined to its own worktree, and Cursor cannot, so Cursor takes reading roles only.',
        "Don't choose by habit alone. Pin the agent you trust for a step, and read what ran in the record that Goodboy keeps.",
      ],
      links: [
        { label: 'Roles', href: `${SITE.doc('agents')}#roles` },
        { label: 'Model per step', href: `${SITE.doc('workflows')}#model-per-step` },
      ],
    },
    {
      id: 'order-and-fallback',
      heading: 'Set an order and a fallback',
      paragraphs: [
        'In Settings under Models, Provider order lists the providers of a workspace, and you set each one to On, Backup only or Off. Provider priority decides which one runs when several fit. By order lets your order win. By load picks the provider that has used the least of its limit.',
        'When a provider hits its limit and another eligible one is connected, the turn can move there, and the chat records where it went. When no provider can take it, the stopped turn offers to continue at the reset time.',
        'When no provider can take a role, the Lead hears each provider and why.',
      ],
      links: [
        {
          label: 'Provider order and Auto',
          href: `${SITE.doc('providers')}#provider-order-and-auto`,
        },
        {
          label: 'Fallback when a limit is hit',
          href: `${SITE.doc('providers')}#fallback-when-a-limit-is-hit`,
        },
        { label: 'Lead', href: `${SITE.doc('agents')}#lead` },
      ],
    },
    {
      id: 'what-carries-over',
      heading: 'What carries from one agent to the next',
      paragraphs: [
        "The goal, the decisions and the running summary belong to the session, not to an agent, so a different agent reads them. Some models, such as Cursor, Codex or Gemini, don't keep the conversation. When a step runs on one of them, its history arrives as a short brief of at most 8,000 estimated tokens.",
      ],
      links: [{ label: 'Context handoff between coding agents', href: SITE.guides.handoff }],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Can Claude Code and Codex work on the same project?',
        answer:
          "Yes. Add the project once and start sessions with either agent, or both in one run. Each branch gets its own worktree, so they don't overwrite each other, and agents in one session read the same goal, decisions and summary. A separate session starts with its own.",
      },
      {
        question: 'Do I need an account with Goodboy?',
        answer:
          'No. Goodboy is free to download and needs no account. You sign in to each coding agent, and your plans stay with the provider.',
      },
      {
        question: 'Do I need all five agents?',
        answer: 'No. One ready agent is enough, and you can add the others when you want them.',
      },
      {
        question: 'Where are my API keys kept?',
        answer: 'In your system password store.',
      },
      {
        question: 'Can I pin one model for a step?',
        answer:
          'Yes. Pin a model gives a workflow step its own provider, model and effort, and a model you pin beats the automatic choice.',
      },
    ],
  },
  cta: {
    heading: 'Start with the agents you already use',
    lead: 'Install Goodboy, check which agents are ready on your computer and start a session with the one you prefer.',
  },
  related: [SITE.guides.costs, SITE.guides.handoff, SITE.guides.parallel],
} as const satisfies Guide;
