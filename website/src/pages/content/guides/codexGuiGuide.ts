import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

const DOCS = 'https://learn.chatgpt.com/docs';

export const CODEX_GUI_GUIDE = {
  path: SITE.guides.codexGui,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Codex CLI GUI: where the Codex app went',
  navLabel: GUIDE_NAV.codexGui,
  description:
    'The Codex GUI now lives inside the ChatGPT desktop app. How to open it from the terminal, which settings it shares with the CLI, and what surprises people.',
  summary: 'Codex inside the ChatGPT app, the settings it shares and the surprises in git.',
  definition:
    'The Codex GUI is part of the ChatGPT desktop app: open the app and choose Codex in the sidebar. It runs on macOS and Windows, with a Linux preview. OpenAI also has an extension for VS Code, Cursor and Windsurf, and Codex is built into Xcode and the JetBrains IDEs.',
  sections: [
    {
      id: 'open-it',
      heading: 'Open it from the terminal',
      paragraphs: [
        'These work with the Codex CLI you already have. We read them in the docs and in the help of version 0.180.0.',
      ],
      steps: [
        {
          text: 'Open the desktop app, or start its installer when it is missing.',
          command: 'codex app',
        },
        {
          text: 'Inside a session, continue the same one in the app. This works on macOS and Windows only.',
          command: '/app',
        },
        {
          text: 'Pick up an earlier terminal session. The list shows the current folder, and --all shows every folder.',
          command: 'codex resume --all',
        },
      ],
      links: [
        { label: 'ChatGPT desktop app', href: `${DOCS}/app` },
        { label: 'Codex IDE extension', href: `${DOCS}/codex/ide` },
      ],
    },
    {
      id: 'sandbox',
      heading: 'Two settings decide what it may touch',
      paragraphs: [
        'Codex runs commands in a sandbox, in the window as in the terminal. One setting says what the sandbox can reach, the other says when Codex stops to ask you. Your defaults live in ~/.codex/config.toml.',
      ],
      steps: [
        {
          text: 'This is the usual pair for a git repository: it edits inside the project and asks before it goes further.',
          command: 'sandbox_mode = "workspace-write"\napproval_policy = "on-request"',
        },
      ],
      items: [
        {
          id: 'no-network',
          title: 'Installing packages asks first',
          paragraphs: [
            'Network access is off by default in workspace-write, so pnpm install fails or asks you. That is the sandbox at work, not a broken setup.',
          ],
          links: [],
        },
        {
          id: 'git-folder',
          title: 'So does a commit',
          paragraphs: [
            'The .git folder is read-only inside that sandbox, even in a project Codex can edit. An agent that wants to commit has to step outside it, and you see a request.',
          ],
          links: [],
        },
        {
          id: 'no-git',
          title: 'A folder without git starts read-only',
          paragraphs: [
            'If Codex explains the change and never makes it, check this first. Run git init, or change the mode with /permissions.',
          ],
          links: [{ label: 'Approvals and security', href: `${DOCS}/agent-approvals-security` }],
        },
        {
          id: 'project-config',
          title: 'A project can bring its own settings',
          paragraphs: [
            'A .codex/config.toml in the repository wins over yours, but only after you trust the project. Flags on the command line win over both.',
          ],
          links: [{ label: 'Config basics', href: `${DOCS}/config-file/config-basic` }],
        },
      ],
    },
    {
      id: 'worktrees',
      heading: 'Your changes may not be on a branch',
      paragraphs: [
        'In the app a chat can work in a worktree, a second checkout of the repository, so it leaves the files you have open alone. Codex makes it under ~/.codex/worktrees and in a detached HEAD, which means no branch holds the work yet.',
        'Press Create branch here in the chat header before you commit or push. And if the tests fail only there, look for ignored files: a .env stays behind unless a .worktreeinclude file lists it.',
      ],
      links: [
        { label: 'Worktrees in Codex', href: `${DOCS}/environments/git-worktrees` },
        { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
      ],
    },
    {
      id: 'from-claude-code',
      heading: 'Coming from Claude Code',
      paragraphs: [
        'Codex can import your setup. Type /import in an idle session and choose Claude Code or Cursor. It brings over the instruction files as AGENTS.md, the MCP servers, the skills and the chats of the last 30 days, and it leaves the original setup as it was.',
      ],
      links: [
        { label: 'Import from another agent', href: `${DOCS}/import` },
        { label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'Codex beside other agents',
      paragraphs: [
        "OpenAI's app is the better choice if Codex is all you run. Goodboy is for the days when Codex writes the code and you want Claude to review it, or the other way round, without pasting the task twice. It uses the Codex on your computer and your own sign-in.",
        'It also shows how much of your Codex windows is left, and when Codex offers a free reset it asks before spending it.',
      ],
      links: [
        { label: 'Usage limits', href: `${SITE.doc('providers')}#usage-limits-chip` },
        { label: 'Use reset', href: `${SITE.doc('providers')}#use-reset` },
        { label: 'Use several coding agents together', href: SITE.guides.together },
        { label: 'What an ADE is', href: SITE.ade },
      ],
    },
  ],
  cta: {
    heading: 'Put Codex and a second agent on one task',
    lead: 'Install Goodboy, check that Codex is signed in and start a session.',
  },
  related: [SITE.guides.gui, SITE.guides.claudeGui, SITE.guides.limits],
} as const satisfies Guide;
