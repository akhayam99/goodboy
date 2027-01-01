import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const COMPARE_TOOLS_GUIDE = {
  path: SITE.guides.compareTools,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Best tools to run AI coding agents, compared',
  navLabel: GUIDE_NAV.compareTools,
  description:
    'Eight tools that run several coding agents at once, compared on systems, agents, license and price from their own pages. Goodboy is ours, and we say so.',
  summary: 'Eight tools by system, license and price, and the way of working each one suits.',
  definition:
    "If you use one agent, its vendor's own app is the best tool and you can stop here. If you run several, choose by where you want them to work: on your computer, on machines you reach from a phone, or in a shared cloud. Goodboy, one of the eight below, is ours, so read its row with that in mind.",
  sections: [
    {
      id: 'table',
      heading: 'Eight tools side by side',
      paragraphs: [
        "All of them can give each task its own copy of the repository, so that isn't in the table. The facts come from each project's site and repository, read on January 1, 2027. We didn't run a benchmark.",
      ],
      table: {
        columns: ['Systems', 'Agents', 'License and price', 'Where agents run'],
        rows: [
          {
            label: 'Conductor',
            cells: [
              'macOS, with an iOS app',
              'Claude Code, Codex, Cursor, OpenCode, Muse Code, Antigravity',
              'From Meta. The app is free, cloud workspaces need a paid plan',
              'Your Mac or its cloud',
            ],
          },
          {
            label: 'T3 Code',
            cells: [
              'macOS, Windows, Linux, iOS, Android, web',
              'Claude Code, Codex, Grok Build, OpenCode, Copilot and others',
              'MIT, free',
              'Your computers',
            ],
          },
          {
            label: 'Orca',
            cells: [
              'macOS, Windows, Linux, iOS, Android',
              'Any agent with a CLI',
              'MIT, free',
              'Your computers, SSH hosts or cloud machines',
            ],
          },
          {
            label: 'Paseo',
            cells: [
              'macOS, Windows, Linux, iOS, Android, web',
              '11 built in, others through the Agent Client Protocol',
              'Apache 2.0, free',
              'Any machine that runs its daemon',
            ],
          },
          {
            label: 'Paradev, formerly Superset',
            cells: [
              'macOS, Linux, iOS, Android, web',
              'Any agent with a CLI',
              'MIT. Free for one person, paid plans add cloud and mobile',
              'Your computer, remote machines or its cloud',
            ],
          },
          {
            label: 'Emdash Classic',
            cells: [
              'macOS, Windows, Linux',
              'Claude Code, Codex, Cursor, OpenCode, Copilot and others',
              'Apache 2.0, free',
              'Your computer or SSH hosts',
            ],
          },
          {
            label: 'Claude Squad',
            cells: [
              'The terminal, on top of tmux',
              'Claude Code, Codex, Gemini, Aider and others',
              'AGPL 3.0, free',
              'Your computer',
            ],
          },
          {
            label: 'Goodboy',
            cells: [
              'macOS, Linux on x86_64',
              'Claude Code, Codex, Cursor, Copilot, OpenCode and others',
              'MIT, free',
              'Your computer',
            ],
          },
        ],
      },
      links: [
        { label: 'Conductor', href: 'https://www.conductor.build/docs' },
        { label: 'T3 Code', href: 'https://github.com/pingdotgg/t3code' },
        { label: 'Orca', href: 'https://github.com/stablyai/orca' },
        { label: 'Paseo', href: 'https://github.com/getpaseo/paseo' },
        { label: 'Paradev', href: 'https://github.com/paradevai/paradev' },
        { label: 'Emdash Classic', href: 'https://github.com/generalaction/emdash' },
        { label: 'Claude Squad', href: 'https://github.com/smtg-ai/claude-squad' },
        { label: 'Goodboy', href: SITE.repo },
      ],
    },
    {
      id: 'by-need',
      heading: 'Choose by what bothers you today',
      paragraphs: [],
      items: [
        {
          id: 'one-agent',
          title: 'You only use one agent',
          paragraphs: [
            "Use its vendor's app. Claude and ChatGPT both run parallel sessions in worktrees, and they get new features first.",
          ],
          links: [
            { label: 'Claude Code in a window', href: SITE.guides.claudeGui },
            { label: 'Codex in a window', href: SITE.guides.codexGui },
          ],
        },
        {
          id: 'phone',
          title: 'You want to answer from your phone',
          paragraphs: [
            'T3 Code, Orca and Paseo have apps for iOS and Android that reach the agents on your own machines. This is not a reason to pick Goodboy, which has nothing for Android.',
          ],
          links: [],
        },
        {
          id: 'team-cloud',
          title: 'Your team wants shared agents in the cloud',
          paragraphs: [
            "Look at Conductor and Paradev. Both run agents on their own machines, so a task goes on after you close the laptop, and both have plans for teams. Goodboy has no cloud, so it isn't the one for this.",
          ],
          links: [],
        },
        {
          id: 'terminal',
          title: 'You want to stay in the terminal',
          paragraphs: [
            'Claude Squad needs tmux and gh, starts with one command and does little else. For two or three agents that may be all you need.',
          ],
          links: [],
        },
        {
          id: 'explaining',
          title: 'You keep explaining the task again',
          paragraphs: [
            'This is the case we built Goodboy for. The goal, the decisions with their reasons and a running summary belong to the task, and each agent on it starts from them. When a plan runs out, the next agent goes on from there. You also review and merge in the same window.',
          ],
          links: [
            { label: 'Shared context in Goodboy', href: SITE.doc('context') },
            { label: 'What an ADE has to do', href: SITE.ade },
          ],
        },
      ],
    },
    {
      id: 'goodboy-weak',
      heading: 'Where Goodboy is behind',
      paragraphs: [
        "It has far fewer users than most tools here, so fewer people have hit your bug before you. There's no ARM64 package for Linux, and a Linux version doesn't update itself. Agents run on your computer only: when it sleeps, they stop.",
      ],
      links: [{ label: 'Goodboy on Linux', href: SITE.guides.linux }],
    },
    {
      id: 'before-you-commit',
      heading: 'Two checks before you settle',
      paragraphs: [
        "See who maintains it. In 2026 Vibe Kanban lost the company behind it and became a community project, and Emdash moved its new work to another product while the classic app gets fixes. Conductor announced in November that it would wind down, and nine days later that it wouldn't. None of this makes them bad tools, but it's worth ten minutes in the changelog.",
        'Then find out what you would take with you. Your branches are in git whatever happens. Chats, notes and decisions may not be, so look for an export or a readable file on disk before you put six months of work in.',
      ],
      links: [
        { label: 'Vibe Kanban announcement', href: 'https://vibekanban.com/blog/shutdown' },
        { label: 'Emdash and Emdash Classic', href: 'https://emdash.com' },
        {
          label: 'Conductor is back',
          href: 'https://www.conductor.build/changelog/0.94.2-conductor-is-back',
        },
        { label: 'What open source covers', href: SITE.guides.openSource },
      ],
    },
  ],
  cta: {
    heading: 'Try Goodboy on one real task',
    lead: "It's free, needs no account and uses the agents you already have.",
  },
  related: [SITE.guides.conductor, SITE.guides.gui, SITE.guides.openSource, SITE.guides.parallel],
} as const satisfies Guide;
