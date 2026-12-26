import type { RoleGlyphName } from '../../../components/RoleGlyph';

type TeamRole = {
  readonly glyph: RoleGlyphName;
  readonly name: string;
  readonly job: string;
  readonly change: string;
};

export const TEAM_ROLES: readonly TeamRole[] = [
  { glyph: 'scout', name: 'Scout', job: 'Finds where something is', change: 'Changes nothing' },
  {
    glyph: 'investigator',
    name: 'Investigator',
    job: 'Finds why something breaks',
    change: 'Changes nothing',
  },
  {
    glyph: 'planner',
    name: 'Planner',
    job: 'Writes the plan you approve',
    change: 'Changes nothing',
  },
  { glyph: 'reviewer', name: 'Reviewer', job: 'Says what is wrong', change: 'Changes nothing' },
  { glyph: 'implementer', name: 'Implementer', job: 'Writes the code', change: 'Changes files' },
  { glyph: 'tester', name: 'Tester', job: 'Writes and runs the tests', change: 'Changes files' },
  { glyph: 'ciFixer', name: 'CI fixer', job: 'Repairs a failing check', change: 'Changes files' },
  { glyph: 'docs', name: 'Docs', job: 'Updates the documentation', change: 'Changes files' },
  { glyph: 'scribe', name: 'Scribe', job: 'Writes the pull request', change: 'Changes its text' },
  { glyph: 'git', name: 'Git', job: 'Rebases and squashes', change: 'Changes commits' },
];
