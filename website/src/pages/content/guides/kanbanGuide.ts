import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

const PROJECTS = 'https://docs.github.com/en/issues/planning-and-tracking-with-projects';

export const KANBAN_GUIDE = {
  path: SITE.guides.kanban,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Kanban board for AI coding agents: what changes',
  navLabel: GUIDE_NAV.kanban,
  description:
    'A board for coding agents needs columns that follow the code, a limit set by your reviews and cards an agent can start from. How to build one on GitHub.',
  summary: 'Columns that follow the code, a limit on review, and a version on GitHub Projects.',
  definition:
    'A kanban board for coding agents shows which tasks an agent can start, which ones run, which wait for you and which are ready to review. It differs from a team board in one way: the agents are never the slow part, you are. So the column to limit is review, and the column to watch is the one that waits for an answer.',
  sections: [
    {
      id: 'what-breaks',
      heading: 'What breaks when agents join a normal board',
      paragraphs: [
        'On a team board a person drags a card to In progress, and the card is roughly true for a day. An agent can start, get stuck and finish in the time between two looks at the board. If someone has to move the card, the board is wrong most of the time.',
        'In progress also hides the state that costs you the most. An agent that waits for a permission looks the same as one that is writing code, and it can wait all afternoon.',
      ],
    },
    {
      id: 'columns',
      heading: 'Four columns, and what moves a card',
      paragraphs: [
        'Each move should come from something that happened in the repository or in the session. If a person has to remember it, it will be late.',
      ],
      table: {
        columns: ['What is in it', 'What moves a card in'],
        rows: [
          {
            label: 'Ready',
            cells: [
              'Tasks an agent could start now without asking you anything',
              'You, after you wrote what done means',
            ],
          },
          {
            label: 'Running',
            cells: ['A branch with an agent on it', 'The agent starts'],
          },
          {
            label: 'Needs you',
            cells: [
              'A question, a permission, a failed check',
              'The agent stops before the work is done',
            ],
          },
          {
            label: 'In review',
            cells: ['A pull request with green checks', 'The draft is marked ready'],
          },
        ],
      },
    },
    {
      id: 'the-card',
      heading: 'A card an agent can start from',
      paragraphs: [
        'A teammate fills the gaps in "Fix the export" by asking around. An agent fills them by guessing. Four lines are usually enough:',
      ],
      steps: [
        {
          text: 'This one is for a service called ledger-core. The last line is the one people forget, and it keeps a small fix from becoming a refactor.',
          command:
            'Goal: The settlement export rounds each line, so totals drift by a cent. Round once, on the total.\nDone when: pnpm test export passes, with a new test for three lines of 0.335.\nStart from: src/export/settlement.ts\nLeave alone: the CSV column order, other teams read it.',
        },
      ],
    },
    {
      id: 'the-limit',
      heading: 'Limit review, not the agents',
      paragraphs: [
        'Count how many agent pull requests you can read properly in a day. Say it is three. When three wait in In review, starting a fourth agent adds a branch that goes stale while main moves on.',
        'So set the limit on In review plus Needs you, and let Running take whatever is left. When you hit it, the next useful thing is a review.',
      ],
      links: [
        { label: 'Review agent pull requests', href: SITE.guides.reviewPrs },
        { label: 'How many sessions you can follow', href: SITE.guides.sessions },
      ],
    },
    {
      id: 'on-github',
      heading: 'Build it on GitHub Projects',
      paragraphs: [
        "You don't need a new tool to try this. A GitHub project with a board layout gets you most of the way.",
      ],
      steps: [
        { text: 'Give the Status field the four values above, plus Done.' },
        {
          text: 'Keep the two workflows GitHub turns on by default. They move merged pull requests and closed issues to Done. No built-in one tells a draft from a pull request that is ready, so the agent has to say it.',
        },
        {
          text: 'Let the GitHub CLI write to projects. You do this once.',
          command: 'gh auth refresh -s project',
        },
        {
          text: 'Add this to the prompt of every agent, for when it starts. Put the name and the number of your project in place of Agents and 4.',
          command:
            'gh pr create --draft --fill --project "Agents"\ngh project item-edit 4 --owner "@me" --url "$(gh pr view --json url -q .url)" --field Status --value "Running"',
        },
        {
          text: 'And this, for when the checks pass.',
          command:
            'gh pr ready\ngh project item-edit 4 --owner "@me" --url "$(gh pr view --json url -q .url)" --field Status --value "In review"',
        },
        {
          text: 'Set a column limit on In review. GitHub only highlights a column over its limit and never blocks a card, so it stays your job to stop.',
        },
      ],
      links: [
        {
          label: 'Built-in automations',
          href: `${PROJECTS}/automating-your-project/using-the-built-in-automations`,
        },
        {
          label: 'Board layout and column limits',
          href: `${PROJECTS}/customizing-views-in-your-project/customizing-the-board-layout`,
        },
      ],
    },
    {
      id: 'the-gap',
      heading: 'What this board still misses',
      paragraphs: [
        "GitHub sees pull requests. It doesn't see a terminal where an agent asked a question, so Needs you stays a column you fill by hand. With two agents that's fine. With six it's where the afternoon goes.",
        "Goodboy reads the sessions themselves. Its lanes are Open, Running, In review and Done, and a card moves when the work does. Whatever waits for you goes to the top of Running, with the question on the card. You can't drag a card to another lane, because the lane says what is true.",
      ],
      figure: 'board',
      links: [
        { label: 'The board in Goodboy', href: `${SITE.doc('board')}#stage-board` },
        { label: 'Needs you', href: `${SITE.doc('board')}#needs-you` },
        { label: 'What an orchestrator does', href: SITE.guides.orchestrator },
        { label: 'What an ADE is', href: SITE.ade },
      ],
    },
  ],
  cta: {
    heading: 'See your agents on a board that moves itself',
    lead: 'Install Goodboy, start two tasks and look at the board while they run.',
  },
  related: [SITE.guides.orchestrator, SITE.guides.sessions, SITE.guides.parallel],
} as const satisfies Guide;
