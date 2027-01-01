import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const CONTEXT_GUIDE = {
  path: SITE.guides.context,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Context engineering for coding agents: what goes where',
  navLabel: GUIDE_NAV.context,
  description:
    'Context engineering for coding agents means deciding what the agent reads and where each fact lives. With a table, a task brief and a way to check yours.',
  summary: 'Where rules, goals, decisions and findings should live, and how to see what loaded.',
  definition:
    'Context engineering for a coding agent is deciding what it has in front of it when it starts, and keeping everything else out. In practice you sort facts by how long they stay true: rules go in a file in the repository, the goal and decisions stay with the task, and code stays in the code, where the agent can read it.',
  sections: [
    {
      id: 'where-facts-live',
      heading: 'Put each fact where it stays true',
      paragraphs: [
        "Most context problems are a fact in the wrong place. A rule typed in a chat is gone tomorrow. Yesterday's decision, written in CLAUDE.md, is still giving orders in March.",
      ],
      table: {
        columns: ['Where it goes', 'How it goes wrong'],
        rows: [
          {
            label: 'Rules for every task',
            cells: [
              'CLAUDE.md or AGENTS.md, in the repository',
              'The file grows until the agent follows half of it',
            ],
          },
          {
            label: 'Rules for one folder',
            cells: [
              'An instruction file in that folder',
              'They sit in the root file, and every task pays for them',
            ],
          },
          {
            label: 'The goal of a task',
            cells: [
              'The issue or the first message',
              'It changes in the chat, and the issue still says the old one',
            ],
          },
          {
            label: 'Decisions, with the reason',
            cells: [
              'A note kept with the task',
              'The reason is missing, so the next agent reopens the question',
            ],
          },
          {
            label: 'What the work found out',
            cells: [
              'The same note. If it holds for everyone, a test or the docs',
              'It stays in a closed chat, and the next agent finds it again',
            ],
          },
          {
            label: 'How the code works',
            cells: [
              'Nowhere else. Give the path of the file',
              'You paste a description, and it goes stale with the next commit',
            ],
          },
        ],
      },
      links: [
        { label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd },
        { label: 'Why coding agents forget', href: SITE.guides.forget },
      ],
    },
    {
      id: 'see-what-loaded',
      heading: 'Look at what your agent reads now',
      paragraphs: [
        'Do this before you write anything new. People often find a file they forgot, or find that the file they rely on never loaded.',
      ],
      steps: [
        {
          text: 'In Claude Code, this shows how full the window is by category, and under Memory files which instruction files loaded.',
          command: '/context all',
        },
        {
          text: 'In Codex, ask from the folder you work in. It reads at most one file for each folder, from the root down, and stops at 32 KiB in total by default.',
          command: 'codex --ask-for-approval never "List the instruction sources you loaded."',
        },
        {
          text: 'Then ask either one a question only your rules can answer, such as which command runs the tests of one package. A wrong answer means the rule is missing, buried or contradicted by another one.',
        },
      ],
      links: [
        {
          label: 'Claude Code: the context window',
          href: 'https://code.claude.com/docs/en/context-window',
        },
        {
          label: 'Codex: AGENTS.md',
          href: 'https://learn.chatgpt.com/docs/agent-configuration/agents-md',
        },
      ],
    },
    {
      id: 'task-brief',
      heading: 'Write the brief for one task',
      paragraphs: [
        'This is the part no file in the repository can hold. It fits in ten lines, and it points at code instead of describing it.',
      ],
      steps: [
        {
          text: 'A brief for a fix in notify-relay.',
          command:
            'Goal: Merchants get one warning before a payout hold, not one per retry.\nDecided: The check goes in the relay, because payments-api has no record of sent mail.\nRuled out: A unique index on the mail table. Two warnings a week apart are valid.\nRead first: src/relay/holdWarning.ts, src/relay/holdWarning.test.ts\nCheck with: pnpm test holdWarning',
        },
      ],
      links: [{ label: 'A template to hand work over', href: SITE.guides.handoff }],
    },
    {
      id: 'what-to-leave-out',
      heading: 'What to leave out',
      paragraphs: [
        "Everything you load is read again with each message, and it competes with the task. Anthropic's advice for CLAUDE.md is to stay under 200 lines, because a longer file costs more and is followed less.",
        "So leave out what a linter already enforces, what the agent can learn by opening the file, and the history of how you got here. Keep what was ruled out, though. It's the one piece of history that saves work.",
        'Send big reads somewhere else. When you need one answer from forty files, ask a subagent for it: it reads them in its own window and returns a few lines.',
      ],
      links: [
        {
          label: 'Claude Code: how memory files load',
          href: 'https://code.claude.com/docs/en/memory',
        },
      ],
    },
    {
      id: 'several-agents',
      heading: 'With several agents, decide who reads what',
      paragraphs: [
        "More agents don't need more context each. A reviewer needs the goal and the decisions, and is better off without the chat that produced the code, because it then checks the result and not the intention. An agent that only searches the code needs the question and nothing else.",
        'Keep one place where decisions are written. If two agents each hold their own list, the lists disagree by the end of the day.',
      ],
      links: [
        { label: 'Multi-agent coding workflow', href: SITE.guides.workflow },
        { label: 'Coding agents in parallel', href: SITE.guides.parallel },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy does it',
      paragraphs: [
        "You can do all of this with files. Goodboy does it for you: the goal, the numbered decisions with their reasons and a running summary stay with the session, whichever vendor each agent comes from. Agents that plan, write or review get the decisions. A scout doesn't, and an agent the Lead starts gets the goal and a brief the Lead wrote for its job. Pick a role on the Context tab to read the page exactly as that agent gets it.",
      ],
      figure: 'context',
      links: [
        { label: 'Who receives what', href: `${SITE.doc('context')}#who-receives-what` },
        { label: 'Context budgets', href: `${SITE.doc('context')}#context-budgets` },
        { label: 'What an ADE is', href: SITE.ade },
      ],
    },
  ],
  cta: {
    heading: 'Write a decision once',
    lead: 'Install Goodboy and start a session. The next one that plans, writes or reviews reads what you decided.',
  },
  related: [SITE.guides.forget, SITE.guides.handoff, SITE.guides.agentsMd, SITE.guides.workflow],
} as const satisfies Guide;
