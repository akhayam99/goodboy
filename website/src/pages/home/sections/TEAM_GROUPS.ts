import type { TeamGroup } from './TeamGroup';

export const TEAM_GROUPS: readonly TeamGroup[] = [
  {
    title: 'These agents read and change nothing',
    agents: [
      { name: 'Scout', job: 'Finds where something is and tries your app in the browser' },
      { name: 'Investigator', job: 'Finds why something breaks' },
      { name: 'Planner', job: 'Writes the plan you approve' },
      { name: 'Reviewer', job: 'Reads the result and says what is wrong' },
    ],
  },
  {
    title: 'These agents change files',
    agents: [
      { name: 'Implementer', job: 'Writes the code' },
      { name: 'Tester', job: 'Writes and runs the tests' },
      { name: 'CI fixer', job: 'Repairs a failing check' },
      { name: 'Docs', job: 'Updates the documentation' },
    ],
  },
  {
    title: 'These agents prepare the pull request',
    agents: [
      { name: 'Scribe', job: 'Writes the description and answers reviewers' },
      { name: 'Git', job: 'Rebases, squashes and renames commits' },
    ],
  },
];
