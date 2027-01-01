import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const AGENTS_MD_GUIDE = {
  path: SITE.guides.agentsMd,
  published: '2026-12-04',
  updated: '2026-12-12',
  title: 'AGENTS.md vs CLAUDE.md: one brief for every agent',
  navLabel: GUIDE_NAV.agentsMd,
  description:
    'AGENTS.md and CLAUDE.md are the brief files Codex and Claude Code read. Which agent reads which, how to keep one file for both, and what to put in it.',
  summary: 'Which agent reads which brief file, how to keep one, and what belongs in it.',
  definition:
    'AGENTS.md and CLAUDE.md are plain markdown files in your repository that tell a coding agent how the project works. Codex reads AGENTS.md, Claude Code reads CLAUDE.md, and one file can serve both.',
  sections: [
    {
      id: 'what-each-file-is',
      heading: 'What each file is for',
      paragraphs: [
        "Both files hold the same kind of text: build and test commands, conventions, and rules the agent can't guess from the code. The agent reads the file when a session starts, so you don't repeat those facts in every prompt.",
        'The two differ only in name and in the tool that reads them. What belongs inside is the same.',
      ],
    },
    {
      id: 'who-reads-which',
      heading: 'Which agent reads which file',
      paragraphs: ['Each tool looks for its own file, and reads it in its own way.'],
      items: [
        {
          id: 'codex-reads',
          title: 'Codex',
          paragraphs: [
            'Codex reads AGENTS.md from the project root down to the folder you work in, at most one file per folder. The file closest to your work comes last. It builds this chain once at start, and by default stops adding files at 32 KiB of combined text.',
          ],
          links: [],
        },
        {
          id: 'claude-reads',
          title: 'Claude Code',
          paragraphs: [
            'Claude Code reads CLAUDE.md at the start of every session. It reads AGENTS.md only when your folder and the folders above it hold no CLAUDE.md, .claude/CLAUDE.md or CLAUDE.local.md.',
            'To load both, set Project instructions to claude-md-and-agents-md in /config, or put an @AGENTS.md import in CLAUDE.md. Check your version, because Claude Code reads AGENTS.md directly only from version 2.1.277.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'one-brief',
      heading: 'Keep one brief for every agent',
      paragraphs: [
        'Two files that say the same thing drift apart. Write the brief once in AGENTS.md and point Claude Code at it, in one of two ways the Claude Code documentation describes.',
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
          text: "Or, if there's nothing Claude-specific to add, make CLAUDE.md a symlink to AGENTS.md. On Windows a clone can turn the symlink into a one-line text file, so prefer the import there.",
          command: 'ln -s AGENTS.md CLAUDE.md',
        },
      ],
    },
    {
      id: 'what-to-put-in',
      heading: 'What to put in it, what to leave out',
      paragraphs: [
        'Write what the agent can\'t read from the code: the exact commands to build, test and lint, the conventions a linter won\'t catch and the things the agent must never do. Write "run pnpm test before you commit", not "test your changes".',
        'Keep it short. The Claude Code documentation targets under 200 lines per CLAUDE.md, because a longer file uses more context and gets followed less well. Rules for one folder go in a file in that folder.',
        "Leave out what changes by the hour. The current goal, yesterday's decisions and the state of the work go stale in a file you commit once, and nobody deletes them.",
      ],
    },
    {
      id: 'template',
      heading: 'A starter template',
      paragraphs: [
        'This brief is for a repository called payments-api in a project called Harborline. Replace each line with a fact from your own project, and keep it under one screen.',
      ],
      steps: [
        {
          text: 'Start from this.',
          command:
            '# payments-api\n\nRetry and refund service for Harborline.\n\n## Commands\n\n- Install: pnpm install\n- Test: pnpm test\n- Lint: pnpm lint\n\n## Conventions\n\n- One module per provider under src/providers/.\n- Every handler takes an idempotency key.\n\n## Never\n\n- Never edit files under src/generated/.\n- Never call ledger-core from a handler directly. Use the client in src/clients/.',
        },
      ],
    },
    {
      id: 'not-enough',
      heading: 'Why a brief file is not enough',
      paragraphs: [
        "A brief file describes the project, not the task. When one agent hands work to the next, the next one also needs the goal, what's decided and where the work stands.",
        'Goodboy carries those three with the session, on top of whatever brief file each agent reads. A decision is recorded once with its reason, and a running summary lists what comes next, written for the next agent.',
      ],
      figure: 'context',
      links: [
        { label: 'Shared context', href: SITE.doc('context') },
        { label: 'Context handoff between coding agents', href: SITE.guides.handoff },
        { label: 'Why coding agents forget', href: SITE.guides.forget },
        { label: 'Where each kind of context goes', href: SITE.guides.context },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'Does Claude Code read AGENTS.md?',
        answer:
          'By default only when your folder and the folders above it have no CLAUDE.md, .claude/CLAUDE.md or CLAUDE.local.md. Otherwise import it from CLAUDE.md or set Project instructions to claude-md-and-agents-md in /config.',
      },
      {
        question: 'Should I symlink CLAUDE.md to AGENTS.md?',
        answer:
          'A symlink works when you have nothing Claude-specific to add. An import line in CLAUDE.md is safer, because it also holds Claude-only rules and survives a Windows clone.',
      },
      {
        question: 'How long should an AGENTS.md be?',
        answer:
          'Short. The Claude Code documentation targets under 200 lines per CLAUDE.md, and Codex stops adding AGENTS.md text at 32 KiB by default.',
      },
      {
        question: 'What is the difference between AGENTS.md and a README?',
        answer:
          'A README is for people who join the project. AGENTS.md is for the agent: exact commands, conventions and limits, in a form it can follow.',
      },
      {
        question: "Where do yesterday's decisions go?",
        answer:
          'Not in the brief file. Keep them with the task, so the agents after it read them. In Goodboy each decision is recorded with its reason.',
      },
    ],
  },
  cta: {
    heading: 'Keep your brief file and add the task context',
    lead: 'Install Goodboy, keep your AGENTS.md as it is, and let the goal and decisions travel with the session.',
  },
  related: [SITE.guides.handoff, SITE.guides.together, SITE.guides.glossary],
} as const satisfies Guide;
