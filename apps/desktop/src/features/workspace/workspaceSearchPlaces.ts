import { NAMES, formerNamesOf } from '../../shared/utils/names';
import { LEAD_AND_WORKFLOWS } from '../settings/workflowsPage';
import { RULES_SECTIONS, type RulesSection } from './rulesSection';

export type WorkspaceSearchPlace = {
  readonly section: string;
  readonly label: string;
  readonly aliases: ReadonlyArray<string>;
};

const OLD_WORDS_OF_RULES_SECTION: Readonly<Record<RulesSection, ReadonlyArray<string>>> = {
  instructions: [NAMES.guidance, ...formerNamesOf(NAMES.guidance)],
  initiative: [
    NAMES.everyRun,
    NAMES.runs,
    ...formerNamesOf(NAMES.runs),
    NAMES.rules,
    'Run defaults',
    'Start as',
    NAMES.permissions,
    ...formerNamesOf(NAMES.permissions),
    'Trust',
    'security-findings',
  ],
  limits: [NAMES.spend, ...formerNamesOf(NAMES.spend)],
  branches: ['After merge'],
  'review-replies': [],
};

const rulesPlaces = (): ReadonlyArray<WorkspaceSearchPlace> =>
  RULES_SECTIONS.map((entry): WorkspaceSearchPlace => ({
    section: entry.id,
    label: entry.label,
    aliases: [...formerNamesOf(entry.label), ...OLD_WORDS_OF_RULES_SECTION[entry.id]],
  }));

export const WORKSPACE_SEARCH_PLACES: ReadonlyArray<WorkspaceSearchPlace> = [
  { section: 'projects', label: NAMES.projects, aliases: formerNamesOf(NAMES.projects) },
  {
    section: 'workflows',
    label: NAMES.workflows,
    aliases: [LEAD_AND_WORKFLOWS, 'Saved steps', ...formerNamesOf(NAMES.workflows)],
  },
  { section: 'models', label: NAMES.models, aliases: formerNamesOf(NAMES.models) },
  ...rulesPlaces(),
];
