import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

const CONDUCTOR = 'https://www.conductor.build';

export const CONDUCTOR_GUIDE = {
  path: SITE.guides.conductor,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Conductor alternatives, and when to stay',
  navLabel: GUIDE_NAV.conductor,
  description:
    'Alternatives to Conductor for running coding agents in parallel, by reason: Linux, open source, privacy or the news about Meta. And when to stay.',
  summary: 'Which tool replaces Conductor for Linux, open source or privacy, and when to stay.',
  definition:
    "The right Conductor alternative depends on why you're leaving. For Linux or Windows, look at T3 Code, Orca or Paseo. If you want open code on your own computer, add Goodboy, which is ours, to those three. If you worry that Conductor is shutting down, it isn't: that plan was cancelled in November 2026.",
  sections: [
    {
      id: 'what-happened',
      heading: 'What happened in November',
      paragraphs: [
        'On November 4, 2026 Conductor said it was joining Meta. The release notes announced the end of Conductor Cloud within weeks, and only critical fixes for the Mac app until early 2027. On November 13 a new release said the opposite: Conductor is back and in development. Versions have come out since, and the last one we saw is from December 21.',
        'So old posts that tell you to leave before a deadline are out of date. Whether you want your agent workspace to belong to Meta is a fair question, but it has no deadline.',
      ],
      links: [
        {
          label: 'Conductor is joining Meta',
          href: `${CONDUCTOR}/changelog/0.93.0-conductor-is-joining-meta`,
        },
        { label: 'Conductor is back', href: `${CONDUCTOR}/changelog/0.94.2-conductor-is-back` },
      ],
    },
    {
      id: 'when-to-stay',
      heading: 'When to stay on Conductor',
      paragraphs: [
        'Stay if your team shares cloud workspaces. Several people can prompt the same agent and hand a workspace to each other. Stay, too, if you work alone on a Mac and nothing bothers you: local use is free, it runs on your own Claude or ChatGPT plan, and its review flow goes as far as the merge.',
      ],
      links: [{ label: 'What is Conductor Cloud', href: `${CONDUCTOR}/docs/cloud` }],
    },
    {
      id: 'by-reason',
      heading: 'Alternatives by reason',
      paragraphs: ["Conductor's side of each answer comes from its docs, read on January 1, 2027."],
      table: {
        columns: ['On Conductor', 'Look at'],
        rows: [
          {
            label: 'You use Linux or Windows',
            cells: [
              'Mac only. The docs offer a waiting list for both',
              'T3 Code, Orca or Paseo on either one. Goodboy on Linux x86_64',
            ],
          },
          {
            label: 'You want to read the code',
            cells: [
              'The site links no public source',
              'T3 Code, Orca and Goodboy are MIT, Paseo is Apache 2.0',
            ],
          },
          {
            label: 'You want no analytics',
            cells: [
              'Local chats stay on your Mac. Usage events and errors go to PostHog',
              'Goodboy and Paseo, which say they send no telemetry',
            ],
          },
          {
            label: "You don't use GitHub",
            cells: ['Setup requires GitHub', 'Goodboy, which also works with GitLab and Bitbucket'],
          },
          {
            label: 'You need an agent it lacks',
            cells: ['Six agents', 'Orca or Paseo, which take almost any CLI'],
          },
          {
            label: 'You repeat yourself to every agent',
            cells: [
              'Notes and handoffs can live in a .context folder in the workspace',
              'Goodboy, which keeps the goal and numbered decisions with the task, for the agents that plan, write and review',
            ],
          },
        ],
      },
      links: [
        { label: 'Conductor install page', href: `${CONDUCTOR}/docs/installation` },
        { label: 'Conductor privacy page', href: `${CONDUCTOR}/docs/reference/privacy` },
        { label: 'T3 Code', href: 'https://github.com/pingdotgg/t3code' },
        { label: 'Orca', href: 'https://github.com/stablyai/orca' },
        { label: 'Paseo', href: 'https://github.com/getpaseo/paseo' },
        { label: 'Every tool side by side', href: SITE.guides.compareTools },
      ],
    },
    {
      id: 'goodboy-or-conductor',
      heading: 'Goodboy or Conductor',
      paragraphs: [
        "Both put each task in its own git worktree, run Claude Code, Codex and Cursor, show the diff and merge the pull request. Conductor's new chat that runs other agents does a job close to what the Lead does in Goodboy.",
        'You would lose the cloud, live work with teammates and the iOS app. You would get a Linux version, the source, the spend of each task with a limit that pauses it, and decisions that stay with the task when you change agent.',
      ],
      figure: 'hero',
      links: [
        { label: 'How Goodboy keeps context', href: SITE.doc('context') },
        { label: 'Limits on a run', href: `${SITE.doc('workflows')}#limit` },
        { label: 'What an ADE is', href: SITE.ade },
      ],
    },
    {
      id: 'move',
      heading: 'Take your work with you',
      paragraphs: [
        'A Conductor workspace is a normal git worktree, usually under ~/conductor/workspaces. Nothing in it is locked in.',
      ],
      steps: [
        {
          text: 'Move cloud workspaces to your Mac first: right-click one and choose Transfer to local.',
        },
        {
          text: 'List the worktrees of your repository, and the branch each one is on.',
          command: 'git worktree list',
        },
        {
          text: 'Commit and push what is not finished. Another tool picks up the branch from there.',
          command:
            'git add -A && git commit -m "wip: move to another tool" && git push -u origin HEAD',
        },
        {
          text: 'Copy what you still need from the .context folder. Git ignores it, so it does not travel with the branch.',
          command: 'ls .context',
        },
        {
          text: 'Save your chats from Settings, Account, Export data. Then archive the workspaces you no longer need.',
        },
      ],
      links: [
        { label: 'What to hand over', href: SITE.guides.handoff },
        { label: 'How git worktrees work', href: SITE.guides.worktrees },
      ],
    },
  ],
  cta: {
    heading: 'Open one of your branches in Goodboy',
    lead: 'Install it next to Conductor and give the same kind of task to both.',
  },
  related: [SITE.guides.compareTools, SITE.guides.linux, SITE.guides.parallel],
} as const satisfies Guide;
