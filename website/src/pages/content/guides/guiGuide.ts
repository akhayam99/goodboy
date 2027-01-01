import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const GUI_GUIDE = {
  path: SITE.guides.gui,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'A GUI for CLI coding agents: what to check first',
  navLabel: GUIDE_NAV.gui,
  description:
    'Four ways to run a CLI coding agent in a window, what each one gives up, and five checks that tell you whether it runs your own CLI and your own plan.',
  summary: 'Four kinds of interface for a terminal agent, and how to check what each one runs.',
  definition:
    "You can run a CLI coding agent in a window in four ways: the vendor's desktop app, an extension in your editor, the vendor's web version, or an app that starts the CLI for you. If you use one agent, start with its vendor's app. The fourth kind pays off when a task moves between agents from different vendors.",
  sections: [
    {
      id: 'four-kinds',
      heading: 'Four kinds of interface',
      paragraphs: [
        'They look alike in a screenshot. Where the agent runs, and whose agents it accepts, is what you live with afterwards.',
      ],
      table: {
        columns: ['Where the agent runs', 'Which agents', 'What you give up'],
        rows: [
          {
            label: "The vendor's desktop app",
            cells: [
              "On your computer, or in the vendor's cloud if you pick it",
              "That vendor's",
              'Scripting, and any agent from another vendor',
            ],
          },
          {
            label: 'An extension in your editor',
            cells: [
              'On your computer, next to the files you have open',
              'One for each extension',
              'Room: the diff, the chat and your own code share one window',
            ],
          },
          {
            label: "The vendor's web version",
            cells: [
              "On the vendor's machines, from a clone of your repository",
              "That vendor's",
              'Your local database, your VPN and files that are not in git',
            ],
          },
          {
            label: 'An app that starts the CLI',
            cells: [
              'On your computer, through the CLI you installed',
              'Every CLI the app supports',
              'The newest CLI feature, until the app supports it',
            ],
          },
        ],
      },
      links: [
        { label: 'Claude Code in a window', href: SITE.guides.claudeGui },
        { label: 'Codex in a window', href: SITE.guides.codexGui },
        { label: 'Tools compared', href: SITE.guides.compareTools },
      ],
    },
    {
      id: 'when-a-window-helps',
      heading: 'When a window helps, and when it gets in the way',
      paragraphs: [
        'A terminal is fine for one agent on one task. The trouble starts when you read a 900 line diff by scrolling back through a chat, or when three agents run in three tabs and one of them has been waiting for your answer since before lunch. A window fixes those two: the diff has its own place, and a stopped session looks different from a running one.',
        'Stay in the terminal for scripts, CI and a server you reach over SSH. Anthropic says it plainly in its own comparison: scripting Claude Code is only possible from the CLI.',
      ],
      links: [
        {
          label: 'Claude Code: platforms compared',
          href: 'https://code.claude.com/docs/en/platforms',
        },
        { label: 'Manage several agent sessions', href: SITE.guides.sessions },
      ],
    },
    {
      id: 'five-checks',
      heading: 'Check what the window really runs',
      paragraphs: [
        'Any app can draw a chat box over an API. Before you move real work into one, spend five minutes on these checks in a repository you know.',
      ],
      steps: [
        {
          text: 'Start a task, then look for the process. If the app runs your CLI, the claude or codex binary you installed is in the list, with its path.',
          command: "ps -ax -o pid,command | grep -E '[c]laude|[c]odex'",
        },
        {
          text: 'Ask the agent which instruction files it loaded. It should name the CLAUDE.md or AGENTS.md of that repository, and your personal one.',
        },
        {
          text: 'Find out who pays. With Claude Code, run /usage in the terminal before and after a task in the app. If your plan did not move, look for an API key in the settings: you may be paying per token.',
        },
        {
          text: 'Ask for something it should not do alone, such as creating an empty file in your home folder. You want to see the question in the window, and to see it again when you look away and come back.',
        },
        {
          text: 'Close the app and look for the session from the terminal. If it is listed, your history stays with the CLI and leaving the app costs you nothing.',
          command: 'claude --resume\ncodex resume',
        },
      ],
      links: [{ label: 'What to allow an agent locally', href: SITE.guides.local }],
    },
    {
      id: 'in-goodboy',
      heading: 'Where Goodboy fits',
      paragraphs: [
        'Goodboy is the fourth kind. It finds the agents already on your computer, signs in through their own login, and runs them on one task with a shared goal, shared decisions and one review page. It is free and runs on macOS and Linux.',
        "If you only use Claude Code or only use Codex, the vendor's app covers most of this, and it gets new features first. Goodboy earns its place when one agent writes, another one reviews and a third takes over at a limit.",
      ],
      figure: 'run',
      links: [
        { label: 'Your agents', href: `${SITE.doc('setup')}#your-agents` },
        { label: 'What an ADE is', href: SITE.ade },
        { label: 'Use several coding agents together', href: SITE.guides.together },
      ],
    },
  ],
  cta: {
    heading: 'Open your CLI agents in one window',
    lead: 'Install Goodboy, let it find the agents you have and start one task.',
  },
  related: [SITE.guides.claudeGui, SITE.guides.codexGui, SITE.guides.agenticIde, SITE.guides.linux],
} as const satisfies Guide;
