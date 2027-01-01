import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

const DOCS = 'https://code.claude.com/docs/en';

export const CLAUDE_GUI_GUIDE = {
  path: SITE.guides.claudeGui,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Claude Code GUI: every way to run it in a window',
  navLabel: GUIDE_NAV.claudeGui,
  description:
    'Claude Code has an official desktop app, a VS Code extension and a web version. What each is for, and how to move a terminal session into the app and back.',
  summary: 'The official app, the extensions and the web, and how to move a session between them.',
  definition:
    "Claude Code has an official GUI: the Code tab of the Claude desktop app. There's also an extension for VS Code, one for JetBrains IDEs and a web version. They share one engine with the terminal, and the ones that run on your computer read the same settings, so trying the app costs you nothing.",
  sections: [
    {
      id: 'official-options',
      heading: 'The official options',
      paragraphs: ["This comes from Anthropic's own platform page, read on January 1, 2027."],
      table: {
        columns: ['What you see', 'Where Claude runs', 'Pick it for'],
        rows: [
          {
            label: 'Desktop app, Code tab',
            cells: [
              'Diffs, a terminal, a preview of your app and parallel sessions in one window',
              'On your computer, over SSH or in the cloud',
              'Reviewing changes, and several sessions side by side',
            ],
          },
          {
            label: 'VS Code extension',
            cells: [
              'A chat panel next to your files, with the edits shown in the editor',
              'On your computer',
              'Small edits while you write code yourself. It also installs in Cursor',
            ],
          },
          {
            label: 'JetBrains plugin',
            cells: [
              "The CLI in the IDE's terminal, with diffs in the IDE's own viewer",
              'On your computer',
              'Keeping the terminal version without leaving IntelliJ, PyCharm or WebStorm',
            ],
          },
          {
            label: 'Web',
            cells: [
              'Sessions in the browser at claude.ai/code',
              "On Anthropic's machines by default",
              'Long tasks that go on after you close the laptop',
            ],
          },
        ],
      },
      links: [
        { label: 'Platforms compared', href: `${DOCS}/platforms` },
        { label: 'The desktop app', href: `${DOCS}/desktop` },
      ],
    },
    {
      id: 'move-a-session',
      heading: 'Move a terminal session into the app and back',
      paragraphs: [
        "You don't have to start over. The app continues the same session, not a copy, so the terminal still finds it afterwards.",
      ],
      steps: [
        {
          text: 'Inside a running session, type this. Claude Code saves the session, opens it in the app and exits. It needs a Claude subscription to move the session itself.',
          command: '/desktop',
        },
        {
          text: 'From the shell, open the last conversation of this folder in the app.',
          command: 'claude --desktop --continue',
        },
        {
          text: 'For an older one, take its id from /status. A session name does not work here, and the session must be closed in every terminal.',
          command: 'claude --desktop --resume <session-id>',
        },
        {
          text: 'To go back, close it in the app and resume it in the terminal.',
          command: 'claude --resume',
        },
      ],
      links: [{ label: 'Coming from the CLI', href: `${DOCS}/desktop#coming-from-the-cli` }],
    },
    {
      id: 'what-changes',
      heading: 'What carries over and what does not',
      paragraphs: [
        "CLAUDE.md, hooks, skills, permission rules in settings.json and the MCP servers in .mcp.json work in both places. These four things don't:",
      ],
      items: [
        {
          id: 'chat-servers',
          title: 'MCP servers you added to the chat app',
          paragraphs: [
            'The Code tab loads the ones in claude_desktop_config.json, and the terminal ignores them. So a tool can work in the window and be missing in the shell. On macOS, claude mcp add-from-claude-desktop copies them over.',
          ],
          links: [],
        },
        {
          id: 'scripts',
          title: 'Scripts',
          paragraphs: [
            'claude --print and --output-format have no counterpart in the app. Keep the CLI for CI and for anything you pipe.',
          ],
          links: [],
        },
        {
          id: 'allowed-tools',
          title: 'Tools allowed for one session',
          paragraphs: [
            'The app has no --allowedTools. Put the rule in a settings file, and remember that it then holds for every session.',
          ],
          links: [],
        },
        {
          id: 'linux-app',
          title: 'Linux outside Debian and Ubuntu',
          paragraphs: [
            'The Linux app is a beta for Debian-based systems. Anthropic tells Fedora and Arch users to stay on the CLI.',
          ],
          links: [
            { label: 'Coding agent apps on Linux', href: SITE.guides.linux },
            { label: 'Claude Desktop on Linux', href: `${DOCS}/desktop-linux` },
          ],
        },
      ],
    },
    {
      id: 'another-app',
      heading: 'When you need another app',
      paragraphs: [
        "For Claude Code alone, the official app is the right place to start. What it can't do is give the next step to an agent from another vendor.",
        "Goodboy starts the Claude Code on your computer beside Codex, Cursor or others, on one task. The goal and the decisions stay with the task, not in one agent's chat. When your Claude plan runs out mid-task, the turn can move to the next agent you ranked, and the chat says where it went.",
      ],
      figure: 'order',
      links: [
        {
          label: 'Fallback when a limit is hit',
          href: `${SITE.doc('providers')}#fallback-when-a-limit-is-hit`,
        },
        { label: 'Claude Code limit reached', href: SITE.guides.claudeLimit },
        { label: 'Several Claude Code sessions at once', href: SITE.guides.claudeSessions },
        { label: 'What an ADE is', href: SITE.ade },
      ],
    },
  ],
  cta: {
    heading: 'Run Claude Code beside your other agents',
    lead: 'Install Goodboy, sign in with your Claude plan and add a second agent when you need one.',
  },
  related: [SITE.guides.gui, SITE.guides.codexGui, SITE.guides.claudeSessions],
} as const satisfies Guide;
