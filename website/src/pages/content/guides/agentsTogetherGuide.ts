import { TOUR_CAPTURES } from '../../../lib/TOUR_CAPTURES';
import { AGENT_NAMES } from '../../../lib/agentNames';
import { LEAD_AGENT_NAMES } from '../../../lib/leadAgentNames';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENTS_TOGETHER_GUIDE = {
  path: SITE.guides.together,
  published: '2026-11-25',
  updated: '2026-12-12',
  title: 'Use Claude Code, Codex and other agents together',
  navLabel: GUIDE_NAV.together,
  description: `Use ${LEAD_AGENT_NAMES} in one workspace and pick the agent for each step.`,
  summary: 'Sign in to each agent from the app, keep your plans and choose who does each step.',
  definition: `You can use ${AGENT_NAMES} in one workspace. Each agent keeps the plan you already pay for, and you choose which one handles each role or step.`,
  sections: [
    {
      id: 'why-mix',
      heading: 'Why use more than one agent',
      paragraphs: [
        'Agents differ in what they do well, in speed and in price. A light model is enough to read code, and a strong one pays off when it plans.',
        'Each plan also has its own usage limit. With two agents connected, work can go on when one of them runs out.',
      ],
    },
    {
      id: 'plan-build-review',
      heading: 'Who plans, who builds, who reviews',
      paragraphs: [
        'A common split uses three roles. One agent plans the steps, another writes the code, and a third reviews the result.',
        "A reviewer that didn't write the code catches more, so give the review to a different agent or model than the build. Choose by results, not by habit, and check what actually ran.",
      ],
    },
    {
      id: 'how-to',
      heading: 'How to set up several agents',
      paragraphs: ['These steps work with the command line tools alone.'],
      steps: [
        { text: 'Install each agent and sign in with the plan or key you already have.' },
        {
          text: 'Write the project rules once in AGENTS.md, and point Claude Code at it with an @AGENTS.md import in CLAUDE.md.',
          command: '@AGENTS.md',
        },
        { text: 'Decide which agent takes which role: plan, build, review.' },
        {
          text: 'When one agent hands over to the next, pass a short brief with the goal, the decisions and where the work stands.',
        },
      ],
      links: [
        { label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd },
        { label: 'Context handoff between coding agents', href: SITE.guides.handoff },
      ],
    },
    {
      id: 'pitfalls',
      heading: 'What to watch for',
      paragraphs: ['Three things go wrong most often when agents share a project.'],
      items: [
        {
          id: 'confinement',
          title: 'Not every agent stays in its folder',
          paragraphs: [
            "Before an agent writes code, check that it can be confined to its own worktree. One that can't should only take reading roles.",
          ],
          links: [],
        },
        {
          id: 'no-shared-memory',
          title: 'Agents share no memory',
          paragraphs: [
            "A second agent can't read the first one's chat. Without a brief, it starts from zero.",
          ],
          links: [],
        },
        {
          id: 'separate-limits',
          title: 'Each plan has its own limit',
          paragraphs: [
            'Usage is counted per provider, so watch each one. A limit you set on one account does nothing for the others.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy runs your agents together',
      paragraphs: [
        'Goodboy runs the agents already installed on your computer. You sign in to each from the app and keep the plans you already pay for.',
      ],
      figure: TOUR_CAPTURES.team,
      items: [
        {
          id: 'sign-in',
          title: 'Connect the agents you have',
          paragraphs: [
            'Setup opens on your agents, with a row for each one: Ready with its version and account, Not signed in, Not installed with the exact command, or Update needed. One ready agent is enough to start. Providers billed by API key sit behind Use an API key instead, and keys stay in your system password store.',
          ],
          links: [
            { label: 'Your agents', href: `${SITE.doc('setup')}#your-agents` },
            { label: 'One page per provider', href: `${SITE.doc('setup')}#one-page-per-provider` },
          ],
        },
        {
          id: 'who-does-what',
          title: 'Roles and a weight for each step',
          paragraphs: [
            'Nine roles come with the app: Scout, Debug, Plan, Implement, Review, Test, Resolve, Docs and Generalist. A workflow step follows its role, or takes a weight (Heavy, Standard or Light) and an effort. Goodboy picks the model when the step runs and records what actually ran.',
          ],
          links: [
            { label: 'Roles', href: `${SITE.doc('agents')}#roles` },
            { label: 'Weight per step', href: `${SITE.doc('workflows')}#weight-per-step` },
            { label: 'Model picker', href: `${SITE.doc('providers')}#model-picker` },
          ],
        },
        {
          id: 'order-and-fallback',
          title: 'An order and a fallback',
          paragraphs: [
            'In Settings › This workspace › Models you set each provider to On, Backup only or Off, in the order you want. When a provider hits its limit, the turn can move to another eligible provider, and the chat records where it went.',
          ],
          links: [
            {
              label: 'Provider order and weights',
              href: `${SITE.doc('providers')}#provider-order-and-weights`,
            },
            {
              label: 'Fallback when a limit is hit',
              href: `${SITE.doc('providers')}#fallback-when-a-limit-is-hit`,
            },
          ],
        },
        {
          id: 'confined-writers',
          title: 'Only confined agents write code',
          paragraphs: [
            "A role that writes code runs only on a provider that can be confined to its worktree. Cursor can't, so it takes reading roles.",
          ],
          links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
        },
        {
          id: 'what-carries-over',
          title: 'Context that carries over',
          paragraphs: [
            "The goal, the decisions and the running summary belong to the session, and each agent gets the part its role needs: an agent the Lead starts gets the goal and its brief. A model that doesn't keep the conversation gets the earlier turns as a short brief of at most 8,000 estimated tokens.",
          ],
          links: [{ label: 'Shared context', href: SITE.doc('context') }],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Can Claude Code and Codex work on the same project?',
        answer:
          "Yes. Give each its own branch in its own worktree so they don't overwrite each other. In Goodboy agents in one session also read the same goal, decisions and summary.",
      },
      {
        question: 'Do I need an account with Goodboy?',
        answer:
          'No. Goodboy is free to download and needs no account. You sign in to each coding agent, and your plans stay with the provider.',
      },
      {
        question: 'Do I need every agent?',
        answer: 'No. One ready agent is enough, and you can add the others when you want them.',
      },
      {
        question: 'Where are my API keys kept?',
        answer: 'In your system password store.',
      },
      {
        question: 'Can I choose the model for a step?',
        answer:
          'You give a workflow step a weight and an effort, and Goodboy picks a model of that weight among the providers you turned on.',
      },
    ],
  },
  cta: {
    heading: 'Start with the agents you already use',
    lead: 'Install Goodboy, check which agents are ready on your computer and start a session with the one you prefer.',
  },
  related: [
    SITE.guides.costs,
    SITE.guides.handoff,
    SITE.guides.parallel,
    SITE.guides.local,
    SITE.guides.agenticIde,
  ],
} as const satisfies Guide;
