import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const MANAGE_SESSIONS_GUIDE = {
  path: SITE.guides.sessions,
  published: '2026-12-04',
  updated: '2026-12-04',
  title: 'Manage multiple AI coding agent sessions on one board',
  navLabel: GUIDE_NAV.sessions,
  description:
    'Run many Claude Code, Codex, Cursor, Gemini and Copilot sessions at once and see at a glance which one needs you, which runs and which is ready for review.',
  summary: 'One board shows every agent session by stage and puts the ones that need you first.',
  definition:
    'Managing multiple coding agent sessions means knowing, at any moment, which sessions run, which wait for you and which are ready to review. A board that sorts sessions by stage does this better than a row of terminal tabs, and it works the same when the agents behind the sessions differ.',
  sections: [
    {
      id: 'what-breaks',
      heading: 'What breaks when you run five agents in terminal tabs',
      paragraphs: [
        "The first problem is that a tab that waits for you looks the same as a tab that works. An agent asks a question, you're in another window, and it sits there until you happen to look.",
        'The second is that the tabs say nothing about the work. You remember that the third tab was the refund fix because you started it third, and a restart of the terminal loses that.',
        'The third is that tabs share a checkout unless you set up a folder for each agent. Two agents in one folder overwrite each other, and then the question of which tab needs you stops mattering.',
      ],
      links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
    },
    {
      id: 'minimum',
      heading: 'The minimum you need to see: running, waiting, in review, done',
      paragraphs: [
        'You need four answers per session. Is an agent working. Does something wait on me, and what. Is there a pull request to read. Is it finished.',
        'In Goodboy a thin colored line at the left edge of each session card gives the stage: gray while open, blue while running, yellow when it needs you, green in review, purple when done. Blue means working and yellow means it needs you.',
      ],
      links: [{ label: 'Session card', href: `${SITE.doc('board')}#session-card` }],
    },
    {
      id: 'board',
      heading: 'A board by stage instead of a tab bar',
      paragraphs: [
        'The board lists every session of a workspace in five lanes: Open, Running, In review, Done and Archive. A session sits in the lane that matches what is happening in it, so you never drag a card to move it.',
        'A card shows the repository and branch, a two-line title, its state, the time of its last move and one signal, such as an open question, a failed check or its pull request number. While an agent works, a line says what it does, in words like Running pnpm test in payments-api.',
        'Rest the pointer on a card to see its age, linked issues, the number of agents, the cost and the pin. A click opens the session on its Overview.',
      ],
      links: [
        { label: 'Stage board', href: `${SITE.doc('board')}#stage-board` },
        { label: 'Run multiple coding agents in parallel', href: SITE.guides.parallel },
      ],
    },
    {
      id: 'needs-you',
      heading: 'Which session needs you',
      paragraphs: [
        'A session that waits on you shows once, as a yellow card at the top of the Running lane, with the oldest wait first. The card says why and for how long, for example the question itself, or an agent failed.',
        'A click opens the session at the exact point that needs you: a question on its answer, a plan on its review, a stopped or paused run on its run. Option Command Down arrow jumps to the next session that needs you.',
        'A card that only waits for a quiet look, such as an approved pull request, stays in In review. That keeps the yellow ones rare enough to mean something.',
      ],
      links: [{ label: 'Needs you', href: `${SITE.doc('board')}#needs-you` }],
    },
    {
      id: 'mixed-agents',
      heading: 'One place for mixed agents',
      paragraphs: [
        'You may use Claude Code for one task, Codex for another, and Cursor, Gemini or Copilot where they fit. The board is about sessions and goals, not about the vendor. A session holds one goal, its agents and, for code, a branch, and each agent in it can come from a different provider.',
        'Goodboy runs the agents you already pay for. Setup shows each of the five with its own status, and a chip in the top bar shows how much of your Claude and Codex plans is left. Copilot turns show a count of premium requests in place of a cost.',
        "Spend is per session. The hover card shows the cost, and the Overview adds up the spend and the agent time of every branch, so you see which session is expensive before the month's bill does.",
      ],
      links: [
        { label: 'Use several coding agents together', href: SITE.guides.together },
        { label: 'Usage limits chip', href: `${SITE.doc('providers')}#usage-limits-chip` },
        { label: 'Control coding agent costs', href: SITE.guides.costs },
      ],
    },
    {
      id: 'notifications',
      heading: 'Notifications without alert fatigue',
      paragraphs: [
        'While no Goodboy window is in front, the app icon shows how many sessions need you, across your workspaces, and the count clears as you answer.',
        'A system banner appears when a session starts to wait on a question, a permission, a plan approval, an agent error, a failed push or failing checks. It is one banner per session and reason, and three or more within 30 seconds become one banner for the workspace. Banners are off until you accept the toast that asks once, and both the banner and the badge have a switch in Settings.',
        'The bell holds the rest. The same problem shows once, and an error that happens again updates its row and brings it back unread, so a loop does not fill the list.',
      ],
      links: [{ label: 'Notifications', href: `${SITE.doc('switching')}#notifications` }],
    },
    {
      id: 'by-hand',
      heading: 'If you stay with terminal tabs',
      paragraphs: [
        'A few habits keep tabs usable. Give each agent its own worktree and name the tab after the branch.',
      ],
      steps: [
        {
          text: 'Create a worktree for each task, so no two agents share a folder.',
          command: 'git worktree add -b fix/refund-retry ../payments-api-refund origin/main',
        },
        {
          text: 'List the worktrees to see what is still open.',
          command: 'git worktree list',
        },
        {
          text: 'Remove a worktree when its branch is merged.',
          command: 'git worktree remove ../payments-api-refund',
        },
      ],
    },
    {
      id: 'how-many',
      heading: 'How many sessions is too many',
      paragraphs: [
        'The limit is how many results you can read, and it is usually lower than how many agents your machine can run. Start with two or three sessions and add one only when the reviews of the others keep up.',
        'Inside one session a Lead can hand work to as many agents as it wants, and four run at once while the others wait under Queued.',
        'Each session has its own limit, so set one before you start and let it pause the runs at the limit when you walk away.',
      ],
      links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'How do I know which Claude Code session needs my input?',
        answer:
          'In Goodboy the session shows as a yellow card at the top of the Running lane, with the question and how long it waited. The app icon also counts the sessions that wait while no window is in front. In plain terminal tabs you have to look at each one.',
      },
      {
        question: 'How many agents can I run at once?',
        answer:
          'There is no fixed number. Your machine, how clearly each task is written and how many results you can review set the limit, and review is usually the tightest. Start with two or three.',
      },
      {
        question: 'Can I see Claude Code and Codex sessions together?',
        answer:
          'Yes. They sit on the same board, in the same lanes. Cursor, Gemini and Copilot work the same way, and you pick the agent for each role or step.',
      },
      {
        question: 'What is the best way to organize agent sessions per branch?',
        answer:
          'One goal per session and one worktree per branch. In Goodboy each branch of a session gets its own worktree and its own pull request, and the card shows the branch.',
      },
    ],
  },
  cta: {
    heading: 'See every agent session in one place',
    lead: 'Install Goodboy, start a session for each goal and let the board tell you which one needs you.',
  },
  related: [SITE.guides.parallel, SITE.guides.together, SITE.guides.worktrees],
} as const satisfies Guide;
