type TeamRole = {
  readonly name: string;
  readonly job: string;
  readonly change: string;
};

export const TEAM_ROLES: readonly TeamRole[] = [
  { name: 'Scout', job: 'Finds where something is', change: 'Changes nothing' },
  { name: 'Investigator', job: 'Finds why something breaks', change: 'Changes nothing' },
  { name: 'Planner', job: 'Writes the plan you approve', change: 'Changes nothing' },
  { name: 'Reviewer', job: 'Says what is wrong', change: 'Changes nothing' },
  { name: 'Implementer', job: 'Writes the code', change: 'Changes files' },
  { name: 'Tester', job: 'Writes and runs the tests', change: 'Changes files' },
  { name: 'CI fixer', job: 'Repairs a failing check', change: 'Changes files' },
  { name: 'Docs', job: 'Updates the documentation', change: 'Changes files' },
  { name: 'Scribe', job: 'Writes the pull request', change: 'Changes its text' },
  { name: 'Git', job: 'Rebases and squashes', change: 'Changes commits' },
];
