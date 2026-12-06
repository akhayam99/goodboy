import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const CONTEXT_HANDOFF_GUIDE = {
  path: SITE.guides.handoff,
  published: '2026-11-25',
  updated: '2026-12-04',
  title: 'Context handoff between coding agents',
  navLabel: GUIDE_NAV.handoff,
  description:
    'Context engineering for coding agents: what to hand the next agent (goal, decisions, running summary), who reads what, and how Goodboy keeps it small.',
  summary: 'What to hand the next agent, who reads it and how the brief stays small.',
  definition:
    "A context handoff passes the goal, the decisions made and a running summary from one coding agent session to the next, so the next agent doesn't start from zero. Goodboy keeps those three with the session, so a new agent starts informed instead of from a blank chat.",
  sections: [
    {
      id: 'what-to-hand-over',
      heading: 'What to hand over',
      paragraphs: [
        "A whole chat is the wrong thing to pass on. It's long, it holds dead ends, and the next agent may run on a model that doesn't keep the conversation. Pass a brief.",
        "The brief has three parts. The goal says what the session is for. The decisions say what's settled. The running summary says where the work stands and what comes next.",
        'Each workflow step in Goodboy starts from a short brief, not from the whole previous chat.',
      ],
      links: [
        { label: 'Shared context', href: SITE.doc('context') },
        { label: 'Why coding agents forget', href: SITE.guides.forget },
        { label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd },
      ],
    },
    {
      id: 'good-handoff',
      heading: 'What a good handoff contains',
      paragraphs: [
        "A handoff summary answers four questions for the agent that reads it. What is the goal, and what's already decided? What's done, and what's still failing or open? And what comes next?",
        "Name the files and the commands that matter, and say what the last agent tried and dropped, so the next one doesn't repeat it. Leave out the chat itself.",
        'In Goodboy the goal, the decisions and the running summary cover those answers. Open questions wait under Needs you, and the Next list of the summary holds the steps in order.',
      ],
      links: [{ label: 'Running summary', href: `${SITE.doc('context')}#running-summary` }],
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
            "It moves the state of one task to the next agent or session. It's short, it's about this task and it can cross from one agent to another.",
          ],
          links: [],
        },
        {
          id: 'compaction',
          title: 'Compaction',
          paragraphs: [
            'It shortens a long chat so the same agent can go on. It stays in that chat and keeps no more than the summary. Detail that the summary dropped is gone for good.',
          ],
          links: [],
        },
        {
          id: 'memory-file',
          title: 'A memory file',
          paragraphs: [
            'A file such as AGENTS.md or CLAUDE.md holds the standing rules of the repository: commands, style and traps. It says nothing about where this task stands, and it goes stale when nobody updates it.',
          ],
          links: [],
        },
        {
          id: 'together',
          title: 'Use them together',
          paragraphs: [
            'The memory file tells every agent how your repository works. The handoff tells the next agent where this task stands. Compaction only buys time inside one chat, so start a fresh session with a handoff when the work changes direction.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'claude-code-to-codex',
      heading: 'Hand off from Claude Code to Codex',
      paragraphs: [
        'The goal, the decisions and the running summary belong to the session and not to an agent, so a different agent reads them. Plan with Claude Code, then give the implement step to Codex. Codex starts from the same brief.',
        "Open the step and use Pin a model to give it its own provider, model and effort. Goodboy records what actually ran. Codex doesn't keep the conversation, so its history arrives as a short brief of at most 8,000 estimated tokens. Your original request is included.",
        'The same works the other way, and between any two of the agents Goodboy runs. When an agent suggests a next role, the new agent starts with the reason and what the previous agent wrote.',
      ],
      links: [
        { label: 'Model per step', href: `${SITE.doc('workflows')}#model-per-step` },
        { label: 'Use several coding agents together', href: SITE.guides.together },
      ],
    },
    {
      id: 'handoff-template',
      heading: 'A handoff template you can paste',
      paragraphs: [
        'This works in any tool, with or without Goodboy. Fill it in before you close the chat, then paste it as the first message to the next agent.',
      ],
      steps: [
        {
          text: 'Copy the template and fill each line with the state of the task. The example is a retry fix in payments-api.',
          command:
            'Goal: Stop retried webhooks posting a second credit in payments-api.\nDecided: Retries use the idempotency key. The queue stays as it is.\nDone: The handler checks the key. Tests for the happy path pass.\nOpen: The retry test for a timeout still fails.\nFiles: src/webhooks/handler.ts, src/webhooks/handler.test.ts\nCommands: pnpm test webhooks\nTried and dropped: A lock on the order row, too slow.\nNext: Fix the timeout test, then open the pull request.',
        },
        {
          text: 'Paste it as the first message of the next agent, and ask it to confirm the goal and the next step in its own words before it edits anything.',
        },
      ],
    },
    {
      id: 'decisions',
      heading: 'Record a decision once',
      paragraphs: [
        'A decision is a choice you settled, such as which queue the retries run on. Record it once and the agents after it read it, so nobody has to reopen it.',
        'Each decision gets a number. To replace or withdraw one you give a reason, and the reason stays next to it. Changed decisions show as Added, Reworded or Withdrawn, and Undo stays while the Context tab is open.',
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
      heading: 'Keep a running summary',
      paragraphs: [
        'The summary opens on the State, which shows a count of blockers or of steps left, and its first sentence. Next lists the steps in order. Learned lists the facts the work found out, written for the next agent.',
        'The Context tab shows the goal, the decisions and the summary in one place, and Copy context lets you take them with you.',
      ],
      links: [
        { label: 'Running summary', href: `${SITE.doc('context')}#running-summary` },
        { label: 'Context tab', href: `${SITE.doc('context')}#context-tab` },
      ],
    },
    {
      id: 'who-reads-what',
      heading: 'Choose who reads what',
      paragraphs: [
        "Planners, implementers, reviewers, debuggers and resolvers read the decisions. Scouts and docs agents don't. Agents the Lead starts read only their brief. You always see everything.",
        'Change visibility in a card menu lists the roles that receive that part. What Goodboy sends shows what each agent gets before it starts.',
      ],
      links: [{ label: 'Who receives what', href: `${SITE.doc('context')}#who-receives-what` }],
    },
    {
      id: 'size-limit',
      heading: 'Keep the brief small',
      paragraphs: [
        'Each part of the brief has its own size, and when the decisions run over, Goodboy keeps the newest. What Goodboy sends shows each part in tokens and each row against the limit of the brief.',
        "When a step runs on a model that doesn't keep the conversation, such as Cursor, Codex or Gemini, its history arrives as at most 8,000 estimated tokens. The original request is always included. If the summary fails, Goodboy tries the other models you allow. Only then does it keep the start and the end of the chat and mark the brief as degraded, with Retry.",
      ],
      links: [
        { label: 'Context budgets', href: `${SITE.doc('context')}#context-budgets` },
        { label: 'Step handoff summary', href: `${SITE.doc('workflows')}#step-handoff-summary` },
      ],
    },
    {
      id: 'plans',
      heading: 'Hand a plan to the implementer',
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
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'What is a context handoff?',
        answer:
          "It passes the goal, the decisions made and a running summary from one coding agent session to the next, so the next agent doesn't start from zero.",
      },
      {
        question: 'How do I hand off work from one coding agent to another?',
        answer:
          "Write down the goal, what's decided, what's done and what comes next, and give it to the next agent as its first message. In Goodboy the session keeps them, so you pin the next agent to the step and it reads the same brief.",
      },
      {
        question: 'Why not paste the whole transcript?',
        answer:
          "A transcript is long and holds dead ends. The next agent may run on a model that doesn't keep the conversation, and a long paste can crowd out the task. A short brief carries the state and leaves the noise.",
      },
      {
        question: 'Does a handoff replace AGENTS.md or CLAUDE.md?',
        answer:
          'No. A memory file holds the standing rules of the repository, and a handoff holds the state of one task. Keep both.',
      },
      {
        question: 'When should I start a fresh session instead of compacting?',
        answer:
          'When the work changes direction, or when the chat holds more dead ends than progress. Hand off the goal, the decisions and the summary, and start clean.',
      },
      {
        question: 'What is context engineering for coding agents?',
        answer:
          'It means choosing what each agent reads: the goal, the decisions and a short summary, in a size that fits. Goodboy shows what each agent gets before it starts.',
      },
      {
        question: 'Do all agents read every decision?',
        answer:
          "No. Planners, implementers, reviewers, debuggers and resolvers do. Scouts, docs agents and agents the Lead starts don't.",
      },
      {
        question: 'Can I edit a decision?',
        answer:
          'Yes. Open it to edit or remove it, and Undo stays while the Context tab is open. A replaced or withdrawn decision keeps its reason.',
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
