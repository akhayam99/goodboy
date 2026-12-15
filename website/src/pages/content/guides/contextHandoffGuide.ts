import { GUIDE_CAPTURES } from '../../../lib/GUIDE_CAPTURES';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const CONTEXT_HANDOFF_GUIDE = {
  path: SITE.guides.handoff,
  published: '2026-11-25',
  updated: '2026-12-12',
  title: 'Context handoff between coding agents',
  navLabel: GUIDE_NAV.handoff,
  description:
    'Context engineering for coding agents: what to hand the next agent (goal, decisions, running summary), who reads what, and how Goodboy keeps it small.',
  summary: 'What to hand the next agent, who reads it and how the brief stays small.',
  definition:
    "A context handoff passes the goal, the decisions made and a running summary from one coding agent session to the next, so the next agent doesn't start from zero.",
  sections: [
    {
      id: 'what-to-hand-over',
      heading: 'What to hand over',
      paragraphs: [
        "A whole chat is the wrong thing to pass on. It's long, it holds dead ends, and the next agent may run on a different tool that can't read it.",
        "Pass a brief in three parts instead. The goal says what the work is for, the decisions say what's settled, and the running summary says where the work stands and what comes next.",
      ],
      links: [{ label: 'Why coding agents forget', href: SITE.guides.forget }],
    },
    {
      id: 'good-handoff',
      heading: 'What a good handoff contains',
      paragraphs: [
        "A good brief answers four questions: what the goal is, what's decided, what's done and still open, and what comes next.",
        "Name the files and the commands that matter. Say what the last agent tried and dropped, so the next one doesn't repeat it.",
      ],
    },
    {
      id: 'handoff-compaction-memory',
      heading: 'Handoff vs compaction vs a memory file',
      paragraphs: ['The three solve different problems, and people often mix them up.'],
      items: [
        {
          id: 'handoff',
          title: 'Handoff',
          paragraphs: [
            'It moves the state of one task to the next agent or session. It is short, about this task only, and can cross from one tool to another.',
          ],
          links: [],
        },
        {
          id: 'compaction',
          title: 'Compaction',
          paragraphs: [
            'It shortens a long chat so the same agent can go on. Detail the summary dropped is gone for good.',
          ],
          links: [],
        },
        {
          id: 'memory-file',
          title: 'A memory file',
          paragraphs: [
            'A file such as AGENTS.md or CLAUDE.md holds the standing rules of the repository: commands, style and traps. It says nothing about where this task stands.',
          ],
          links: [{ label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd }],
        },
      ],
    },
    {
      id: 'handoff-template',
      heading: 'A handoff template you can paste',
      paragraphs: [
        'This works in any tool. Fill it in before you close the chat, then paste it as the first message to the next agent.',
      ],
      steps: [
        {
          text: 'Fill each line with the state of the task. The example is a retry fix in payments-api.',
          command:
            'Goal: Stop retried webhooks posting a second credit in payments-api.\nDecided: Retries use the idempotency key. The queue stays as it is.\nDone: The handler checks the key. Tests for the happy path pass.\nOpen: The retry test for a timeout still fails.\nFiles: src/webhooks/handler.ts, src/webhooks/handler.test.ts\nCommands: pnpm test webhooks\nTried and dropped: A lock on the order row, too slow.\nNext: Fix the timeout test, then open the pull request.',
        },
        {
          text: 'Paste it as the first message of the next agent, and ask it to repeat the goal and the next step in its own words before it edits anything.',
        },
      ],
    },
    {
      id: 'claude-code-to-codex',
      heading: 'Hand off from Claude Code to Codex',
      paragraphs: [
        "Codex can't read a Claude Code conversation, so the brief is the only bridge. Plan with Claude Code, ask it to fill the template, and start Codex on the same branch with the brief as its first message.",
        'Keep the standing rules in AGENTS.md and import it from CLAUDE.md, so both agents follow the same ones. The same works in the other direction and between any two agents.',
      ],
      links: [{ label: 'Use several coding agents together', href: SITE.guides.together }],
    },
    {
      id: 'size-limit',
      heading: 'Keep the brief small',
      paragraphs: [
        "A long paste crowds out the task in the next agent's context. Keep only what the next step needs, and drop decisions that a newer one replaced.",
        'Start a fresh session with a handoff when the work changes direction, or when the chat holds more dead ends than progress.',
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy keeps the handoff for you',
      paragraphs: [
        'Goodboy keeps the goal, the decisions and the running summary with the session, not with one agent. Each workflow step starts from a short brief, whichever provider runs it.',
      ],
      figure: GUIDE_CAPTURES.context,
      items: [
        {
          id: 'decisions',
          title: 'Decisions recorded once',
          paragraphs: [
            'Each decision gets a number. To replace or withdraw one you give a reason, and the reason stays next to it. Changes show as Added, Reworded or Withdrawn, and Undo stays while the Context tab is open.',
          ],
          links: [
            { label: 'Decisions', href: `${SITE.doc('context')}#decisions` },
            {
              label: 'See why each decision was made',
              href: `${SITE.doc('context')}#see-why-each-decision-was-made`,
            },
          ],
        },
        {
          id: 'running-summary',
          title: 'A running summary',
          paragraphs: [
            'The summary opens on the State, with a count of blockers or steps left. Next lists the steps in order, and Learned lists what the work found out, written for the next agent. Copy context takes the goal, decisions and summary with you.',
          ],
          links: [
            { label: 'Running summary', href: `${SITE.doc('context')}#running-summary` },
            { label: 'Context tab', href: `${SITE.doc('context')}#context-tab` },
          ],
        },
        {
          id: 'who-reads-what',
          title: 'Who reads what',
          paragraphs: [
            "Planners, implementers, reviewers, debuggers and resolvers read the decisions. Scouts and docs agents don't, and agents the Lead starts read only their brief. What Goodboy sends shows what each agent gets before it starts.",
          ],
          links: [{ label: 'Who receives what', href: `${SITE.doc('context')}#who-receives-what` }],
        },
        {
          id: 'brief-size',
          title: 'A brief with a size limit',
          paragraphs: [
            "Each part of the brief has its own size, and when the decisions run over, the newest are kept. A model that doesn't keep the conversation gets the earlier turns as at most 8,000 estimated tokens, with your original request included.",
          ],
          links: [{ label: 'Context budgets', href: `${SITE.doc('context')}#context-budgets` }],
        },
        {
          id: 'plans',
          title: 'Plans handed to the implementer',
          paragraphs: [
            'A plan goes straight to the next agent. It moves from Ready to run to Ran and shows which agent used it.',
          ],
          links: [
            {
              label: 'Plans handed to the next agent',
              href: `${SITE.doc('context')}#plans-handed-to-the-next-agent`,
            },
          ],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'How do I hand off work from one coding agent to another?',
        answer:
          "Write down the goal, what's decided, what's done and what comes next, and give it to the next agent as its first message. In Goodboy the session keeps them, so the next agent reads the same brief.",
      },
      {
        question: 'Why not paste the whole transcript?',
        answer:
          'A transcript is long and holds dead ends, and a long paste can crowd out the task. A short brief carries the state and leaves the noise.',
      },
      {
        question: 'Does a handoff replace AGENTS.md or CLAUDE.md?',
        answer:
          'No. A memory file holds the standing rules of the repository, and a handoff holds the state of one task. Keep both.',
      },
      {
        question: 'What is context engineering for coding agents?',
        answer:
          'It means choosing what each agent reads: the goal, the decisions and a short summary, in a size that fits. Goodboy shows what each agent gets before it starts.',
      },
      {
        question: 'Can I edit a decision?',
        answer:
          'In Goodboy, yes. Open it to edit or remove it, and Undo stays while the Context tab is open. A replaced or withdrawn decision keeps its reason.',
      },
      {
        question: 'Does the context leave my computer?',
        answer:
          'Your tasks, decisions and settings stay on your computer. An agent receives its brief like any prompt, and the prompt goes to the provider you chose.',
      },
    ],
  },
  cta: {
    heading: 'Stop retelling the story to every agent',
    lead: 'Install Goodboy and start a session. Record a decision and the next agent reads it.',
  },
  related: [SITE.guides.parallel, SITE.guides.together, SITE.guides.glossary],
} as const satisfies Guide;
