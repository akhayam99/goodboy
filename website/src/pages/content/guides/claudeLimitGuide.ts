import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

const DOCS = 'https://code.claude.com/docs/en';

export const CLAUDE_LIMIT_GUIDE = {
  path: SITE.guides.claudeLimit,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Claude Code usage limit reached: what to do next',
  navLabel: GUIDE_NAV.claudeLimit,
  description:
    'What each Claude Code limit message means, when it resets and how to go on: wait, change model, buy usage or hand the work to another agent.',
  summary: 'What the message means, when it resets and how to go on in another agent.',
  definition:
    'Look at which limit the message names. An Opus or Sonnet limit goes away when you type /model and pick a model from another family. A session or weekly limit covers every model, so you wait for the time in the message, buy extra usage or move the work to another agent. Your session and your files stay as they are.',
  sections: [
    {
      id: 'the-messages',
      heading: 'What the message means',
      paragraphs: [
        "Some of these are not about your plan at all. The wording comes from Anthropic's error reference, read on January 1, 2027.",
      ],
      table: {
        columns: ['What happened', 'What to do'],
        rows: [
          {
            label: "You've hit your session limit",
            cells: ['The 5-hour window is full, for every model', 'Wait for the time shown'],
          },
          {
            label: "You've hit your weekly limit",
            cells: [
              'The week is used up, for every model',
              'Wait for the day shown, buy usage or switch agent',
            ],
          },
          {
            label: "You've hit your Opus limit, or Sonnet limit",
            cells: ['Only that model family is used up', 'Type /model and pick another family'],
          },
          {
            label: 'A message about your monthly spend',
            cells: [
              'The plan ran out, and so did the extra usage you allowed',
              'Raise the limit in Settings, Usage on claude.ai, or wait for the reset the message names',
            ],
          },
          {
            label: 'Server is temporarily limiting requests',
            cells: ['Not your plan. The service is busy', 'Try again in a few minutes'],
          },
          {
            label: 'Request rejected (429)',
            cells: [
              'The API key or the gateway you go through is limited',
              'Type /status. An ANTHROPIC_API_KEY left in your shell can replace your plan without telling you',
            ],
          },
        ],
      },
      links: [{ label: 'Claude Code error reference', href: `${DOCS}/errors` }],
    },
    {
      id: 'wait',
      heading: 'If you wait, leave the session open',
      paragraphs: [
        'Recent versions wait for you. The bottom of the session says "Continuing automatically at" with the time, and Claude picks the task up after the reset. If you quit, that wait is cancelled, and it does not come back when you resume.',
        'Two things can still stop it. A permission question pauses the task until you answer, and if the computer slept through the reset you may have to press Enter. Type /usage to see every window with its reset time.',
      ],
      links: [
        {
          label: 'How the automatic wait works',
          href: `${DOCS}/interactive-mode#wait-for-a-usage-limit-to-reset`,
        },
      ],
    },
    {
      id: 'buy',
      heading: 'If you buy more usage',
      paragraphs: [
        'Type /usage-credits. On Pro and Max you turn on credits past the plan, and on Team and Enterprise the command asks your admin. They are billed apart from the subscription, so set a monthly limit in the same place before you go on. It makes sense when an hour of work is left, and much less on the second day of the week.',
      ],
      links: [
        { label: 'Usage credits', href: `${DOCS}/costs#add-usage-credits-to-your-subscription` },
        { label: 'Control coding agent costs', href: SITE.guides.costs },
      ],
    },
    {
      id: 'switch',
      heading: 'If you go on with another agent',
      paragraphs: [
        "Once the limit has stopped it, Claude can't write you a summary, because that would be a request too. Everything you need is still on disk. This takes about five minutes.",
      ],
      steps: [
        {
          text: 'Cancel the automatic wait first. Press Esc at an empty prompt, or Ctrl+C, until the line says it is cancelled. Skip this and Claude starts again at the reset, on the same files as the new agent. In the desktop app, untick Auto-continue when limits reset.',
        },
        {
          text: 'Save the work on its branch, finished or not. The next agent reads the diff much better than a description of it.',
          command: 'git add -A && git commit -m "wip: stopped at Claude limit"',
        },
        {
          text: "Write down the three things the diff can't show: the goal, what you decided and why, and what you were about to do. You can still scroll up in the session to find them. Save them as HANDOFF.md.",
          command:
            'Goal: Retried webhooks must not post a second credit in payments-api.\nDecided: Use the idempotency key. Not a queue lock, it blocks refunds.\nNext: The timeout test in handler.test.ts still fails.',
        },
        {
          text: 'Start the next agent in the same folder. Asking it to repeat the plan first catches a misunderstanding while it is still cheap.',
          command:
            'codex "Read HANDOFF.md and the last commit. Tell me the goal and the next step in your own words, then wait."',
        },
        {
          text: 'If that agent is Codex, you can bring the chat itself. Type this in an idle session and choose Claude Code: it imports your recent chats and your CLAUDE.md.',
          command: '/import',
        },
      ],
      links: [
        {
          label: 'Codex: import from another agent',
          href: 'https://learn.chatgpt.com/docs/import',
        },
        { label: 'What a good handoff contains', href: SITE.guides.handoff },
      ],
    },
    {
      id: 'come-back',
      heading: 'When the limit resets',
      paragraphs: [
        "Your old session is there, but it remembers the code as it was. Tell it what changed before you ask for more, or it may undo the other agent's work.",
      ],
      steps: [
        {
          text: 'Continue the last conversation of this folder.',
          command:
            'claude --continue "Another agent worked on this branch while you were away. Read git log and the diff since your last commit before you change anything."',
        },
      ],
    },
    {
      id: 'next-time',
      heading: 'How to see it coming',
      paragraphs: [
        'Claude Code warns you when most of a window is used. That warning is the best moment to ask for the handoff file, because Claude can still write it. On some plans the line then says "wrapping up", which means it has a small allowance left to reach a stopping point.',
        'Goodboy does the switch for you. When Claude runs out in the middle of a turn, the turn can go on with the next provider in your order, which is told the files, commands and text that came before. If you pinned the model, or Claude is your only provider, the turn offers to continue at the reset time instead, and starts only if you click it.',
      ],
      links: [
        {
          label: 'Fallback when a limit is hit',
          href: `${SITE.doc('providers')}#fallback-when-a-limit-is-hit`,
        },
        { label: 'How other agents limit usage', href: SITE.guides.limits },
        { label: 'What an ADE is', href: SITE.ade },
      ],
    },
  ],
  cta: {
    heading: 'Keep working when one plan runs out',
    lead: 'Install Goodboy, connect a second agent and choose who takes over from Claude.',
  },
  related: [SITE.guides.limits, SITE.guides.handoff, SITE.guides.costs, SITE.guides.claudeGui],
} as const satisfies Guide;
