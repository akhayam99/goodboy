import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const FORGET_GUIDE = {
  path: SITE.guides.forget,
  published: '2026-12-04',
  updated: '2026-12-16',
  title: 'Why your coding agent keeps forgetting, and how to fix it',
  navLabel: GUIDE_NAV.forget,
  description:
    'Your coding agent forgets between sessions and drops rules mid task. Why it happens, the note that survives a context reset and when to start fresh.',
  summary:
    'Why a new session lacks the earlier chat, what compaction loses and what to write down.',
  definition:
    "A coding agent forgets because a new session starts without the chat history of the last one. Project instructions load again, but they don't hold the goal or the decisions of one task, so the fix is to write those down outside the chat.",
  sections: [
    {
      id: 'why-it-forgets',
      heading: 'Why an agent forgets',
      paragraphs: [
        "The context window holds the conversation, the files the agent read, the output of its commands and the instructions it loaded. It's all the agent sees, and it's gone when the session closes.",
        "A new Claude Code session loads your CLAUDE.md, and the notes it saved itself when auto memory is on. It doesn't load the conversation history, so it knows only what you or the tool wrote down.",
        "Switching agents has the same effect. A second agent can't read the first one's chat unless you give it something to read.",
      ],
    },
    {
      id: 'long-sessions',
      heading: 'What happens in a long session',
      paragraphs: [
        'A session also forgets while it runs. As the window fills with files and command output, the tool compacts the conversation into a summary. Claude Code documents that the summary keeps your requests and key code, and that detailed instructions from early on may be lost.',
        'Developers call the slow loss of quality in a long session context rot. No documented threshold exists, so watch for the signs: the agent repeats a mistake you corrected, drops a rule you stated at the start, or reopens a choice you settled.',
        'Long sessions also cost more, because every request sends the whole conversation again.',
      ],
      links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
    },
    {
      id: 'when-to-start-fresh',
      heading: 'When to start a fresh session',
      paragraphs: [
        'Write down what the next session needs first, then start fresh in any of these three cases.',
      ],
      items: [
        {
          id: 'fresh-new-task',
          title: 'The task changes',
          paragraphs: [
            "Claude Code recommends clearing the session between unrelated tasks, so the next task doesn't carry the history of the last one.",
          ],
          links: [],
        },
        {
          id: 'fresh-same-mistake',
          title: 'You corrected the same mistake twice',
          paragraphs: [
            'A third correction lands in a conversation that already holds two failed attempts. Clear it and write one better prompt that folds in what you learned.',
          ],
          links: [],
        },
        {
          id: 'fresh-new-job',
          title: 'The job changes',
          paragraphs: [
            "A review gets better when the reviewer hasn't watched the code being written.",
          ],
          links: [],
        },
      ],
    },
    {
      id: 'what-to-write-down',
      heading: 'What to write down',
      paragraphs: [
        "A good note is short and written for a reader who wasn't there. It has four parts.",
      ],
      items: [
        {
          id: 'goal',
          title: 'The goal',
          paragraphs: ['One or two sentences on what the work is for, and what done looks like.'],
          links: [],
        },
        {
          id: 'decisions',
          title: 'The decisions',
          paragraphs: [
            'What\'s settled, with the reason. "Retries run on the ledger-core queue, because payments-api must not hold the lock." A decision without a reason gets reopened.',
          ],
          links: [],
        },
        {
          id: 'state',
          title: 'Where the work stands',
          paragraphs: [
            "What's done, what's half done and what's next. Mark each finished step as done in plain words, so the next agent doesn't redo it, and name the failing check and the file.",
          ],
          links: [],
        },
        {
          id: 'learned',
          title: 'What the work found out',
          paragraphs: [
            'Facts the next agent would otherwise rediscover: the test that needs a seed, the endpoint that rate limits.',
          ],
          links: [],
        },
      ],
    },
    {
      id: 'where-to-keep-it',
      heading: 'Where to keep it',
      paragraphs: [
        "Rules that hold for every task, such as build commands and conventions, belong in the brief file of the repository. The goal and decisions of one task change daily, so they don't belong in a file you commit once.",
        'To control what a compaction keeps, Claude Code lets you add a Compact Instructions section to CLAUDE.md, or run a compact with a focus.',
      ],
      links: [
        { label: 'Context engineering for coding agents', href: SITE.guides.context },
        { label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd },
      ],
    },
    {
      id: 'doing-it-automatically',
      heading: 'How Goodboy keeps it for you',
      paragraphs: [
        'Goodboy keeps the goal, the decisions and a running summary with the session, so a new agent starts informed instead of from a blank chat. Each decision is recorded once with its reason, and the summary lists what comes next and what the work learned.',
        "A step on a model that doesn't keep the conversation gets the earlier turns as at most 8,000 estimated tokens, with your original request. The Overview shows how full the context of each running agent is, in the card of its model mark.",
      ],
      figure: 'context',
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
        question: 'Why does Claude Code forget what we did yesterday?',
        answer:
          'A new session starts with a fresh context window and no history of earlier sessions. It still loads CLAUDE.md and, when auto memory is on, the notes the tool saved. The goal and decisions of the earlier task are in neither unless you write them down.',
      },
      {
        question: 'How do I write instructions that survive a context reset?',
        answer:
          "Keep them out of the chat. Put lasting rules in the brief file, and write the task note with its goal, decisions with reasons, what is done and what is next. A new session that reads the note knows what it already did and doesn't start over.",
      },
      {
        question: 'What is context rot?',
        answer:
          'The loss of quality in a long session, shown by repeated mistakes, forgotten rules and reopened decisions. There is no fixed threshold, so judge by those signs.',
      },
      {
        question: 'When should I start a new session?',
        answer:
          'When the task changes, when you have corrected the same mistake twice, or when a different agent should look at the work. Write the handoff note first.',
      },
      {
        question: 'Is compaction safe?',
        answer:
          'It keeps your requests and key code, but detailed instructions from early in the conversation can be lost. Put lasting rules in the brief file, not in the chat.',
      },
      {
        question: 'Do I need a memory tool, or is a file enough?',
        answer:
          'A file covers rules that hold for every task. The goal and decisions of one task change too fast for a file, so keep them with the session.',
      },
    ],
  },
  cta: {
    heading: 'Stop starting every session from zero',
    lead: 'Install Goodboy and start a session. The goal, the decisions and the summary travel to the next agent.',
  },
  related: [SITE.guides.handoff, SITE.guides.agentsMd, SITE.guides.glossary],
} as const satisfies Guide;
