import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENTS_MD_GUIDE = {
  path: SITE.guides.agentsMd,
  published: '2026-12-04',
  updated: '2026-12-04',
  title: 'AGENTS.md vs CLAUDE.md: one brief for every agent',
  navLabel: GUIDE_NAV.agentsMd,
  description:
    'AGENTS.md and CLAUDE.md are the brief files Codex and Claude Code read. Which agent reads which, how to keep one file for both, and what to put in it.',
  summary: 'Which agent reads which brief file, how to keep one, and what belongs in it.',
  definition:
    'AGENTS.md and CLAUDE.md are plain markdown files in your repository that tell a coding agent how the project works. Codex reads AGENTS.md, Claude Code reads CLAUDE.md, and one file can serve both. Neither file holds the goal or the decisions of the task in front of you.',
  sections: [
    {
      id: 'what-each-file-is',
      heading: 'What each file is for',
      paragraphs: [
        'Both files hold the same kind of text: build and test commands, conventions, and rules the agent cannot guess from the code. The agent reads the file at the start of a session, so you stop repeating those facts in every prompt.',
        'AGENTS.md is the file Codex looks for. CLAUDE.md is the file Claude Code looks for. They differ in the name and in the tool that reads them, not in what belongs inside.',
      ],
    },
    {
      id: 'who-reads-which',
      heading: 'Which agent reads which file',
      paragraphs: [
        'Codex reads AGENTS.md. It starts at the project root and walks down to the folder you work in, reads at most one file per folder, and joins them from the root down, so the file closest to your work comes last. It builds this chain once when it starts, and by default it stops adding files once the combined text reaches 32 KiB.',
        'Claude Code reads CLAUDE.md at the start of every session. It can also read AGENTS.md, but by default only when your working folder and the folders above it hold no CLAUDE.md, .claude/CLAUDE.md or CLAUDE.local.md. When one of them exists, it reads those files and skips AGENTS.md. In /config, the Project instructions setting changes this: claude-md-and-agents-md loads both files. An @AGENTS.md import in CLAUDE.md does the same without the setting.',
        'Check the version you run, because this behavior is recent. Claude Code reads AGENTS.md directly from version 2.1.277, and some sessions cannot read it at all.',
      ],
    },
    {
      id: 'one-brief',
      heading: 'Keep one brief for every agent',
      paragraphs: [
        'Two files that say the same thing drift apart. Write the brief once in AGENTS.md and point Claude Code at it. The Claude Code documentation describes two ways.',
        'The import keeps room for instructions only Claude Code needs. The symlink is fine when you need none, but it is a poor fit on Windows, where a clone can end up with a one-line text file in place of your brief.',
      ],
      steps: [
        {
          text: 'Put the full brief in AGENTS.md at the repository root.',
        },
        {
          text: 'Create a short CLAUDE.md that imports it, and add anything only Claude Code needs below the import.',
          command: '@AGENTS.md\n\n## Claude Code\n\nUse plan mode for changes under src/billing/.',
        },
        {
          text: 'Or, with nothing Claude-specific to add, make CLAUDE.md a symlink to AGENTS.md.',
          command: 'ln -s AGENTS.md CLAUDE.md',
        },
      ],
    },
    {
      id: 'what-to-put-in',
      heading: 'What to put in it, what to leave out',
      paragraphs: [
        'Write what the agent cannot read from the code. Name the exact commands to build, test and lint. State the conventions a linter will not catch, and the things the agent must never do. Write "run pnpm test before you commit", not "test your changes".',
        'Keep it short. The Claude Code documentation targets under 200 lines per CLAUDE.md file, because a longer file uses more context and the agent follows it less well. Move rules that matter for one folder into that folder.',
        "Leave out what changes by the hour. The current goal, yesterday's decisions and the state of the work do not belong in a file you commit once. They go stale, and nobody deletes them.",
      ],
    },
    {
      id: 'template',
      heading: 'A starter template',
      paragraphs: [
        'This is a small brief for a repository called payments-api in a project called Harborline. Replace each line with a fact from your own project.',
      ],
      steps: [
        {
          text: 'Start from this and keep it under one screen.',
          command:
            '# payments-api\n\nRetry and refund service for Harborline.\n\n## Commands\n\n- Install: pnpm install\n- Test: pnpm test\n- Lint: pnpm lint\n\n## Conventions\n\n- One module per provider under src/providers/.\n- Every handler takes an idempotency key.\n\n## Never\n\n- Never edit files under src/generated/.\n- Never call ledger-core from a handler directly. Use the client in src/clients/.',
        },
      ],
    },
    {
      id: 'not-enough',
      heading: 'Why a brief file is not enough',
      paragraphs: [
        'A brief file describes the project. It does not describe the task. When one agent hands work to the next, the next agent also needs the goal, what is already decided and where the work stands.',
        'Goodboy carries those three with the session, on top of whatever brief file each agent reads. A decision is recorded once with its reason, and planners, implementers, reviewers, debuggers and resolvers read it. A running summary lists what comes next and what the work learned, written for the next agent. Keep the file for the project and the session context for the task.',
      ],
      links: [
        { label: 'Shared context', href: SITE.doc('context') },
        { label: 'Context handoff between coding agents', href: SITE.guides.handoff },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Does Claude Code read AGENTS.md?',
        answer:
          'Yes, by default only when your working folder and the folders above it have no CLAUDE.md, .claude/CLAUDE.md or CLAUDE.local.md. Otherwise it skips AGENTS.md, unless you import it from CLAUDE.md or set Project instructions to claude-md-and-agents-md in /config.',
      },
      {
        question: 'Should I symlink CLAUDE.md to AGENTS.md?',
        answer:
          'A symlink works when you have nothing Claude-specific to add. An import line in CLAUDE.md is safer, because it also holds Claude-only rules and survives a Windows clone.',
      },
      {
        question: 'How long should an AGENTS.md be?',
        answer:
          'Short. The Claude Code documentation targets under 200 lines per CLAUDE.md, and Codex stops adding AGENTS.md text at 32 KiB by default. Put rules for one folder in a file in that folder.',
      },
      {
        question: 'What is the difference between AGENTS.md and a README?',
        answer:
          'A README is for people who join the project. AGENTS.md is for the agent: exact commands, conventions and limits, in a form it can follow.',
      },
      {
        question: "Where do yesterday's decisions go?",
        answer:
          'Not in the brief file. Record them as decisions of the session, so the agents after it read them. In Goodboy each decision keeps its reason.',
      },
    ],
  },
  cta: {
    heading: 'One brief, and the task context on top',
    lead: 'Install Goodboy, keep your AGENTS.md as it is, and let the goal and decisions travel with the session.',
  },
  related: [SITE.guides.handoff, SITE.guides.together, SITE.guides.glossary],
} as const satisfies Guide;
