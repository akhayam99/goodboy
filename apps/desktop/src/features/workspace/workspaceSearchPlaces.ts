import { NAMES, formerNamesOf } from '../../shared/utils/names';
import { LEAD_AND_WORKFLOWS } from '../settings/workflowsPage';
import { RULES_GROUPS } from './rulesSection';

export type WorkspaceSearchPlace = {
  readonly section: string;
  readonly label: string;
  readonly aliases: ReadonlyArray<string>;
};

const OLD_WORDS_OF_RULES_SECTION: Readonly<Record<string, ReadonlyArray<string>>> = {
  initiative: [
    LEAD_AND_WORKFLOWS,
    NAMES.everyRun,
    NAMES.runs,
    ...formerNamesOf(NAMES.runs),
    NAMES.rules,
    NAMES.workflows,
    'Run defaults',
    'Start as',
  ],
  trust: ['Security findings', 'security-findings'],
  branches: ['After merge'],
};

const rulesPlaces = (): ReadonlyArray<WorkspaceSearchPlace> =>
  RULES_GROUPS.flatMap((group) =>
    group.sections.map((entry): WorkspaceSearchPlace => ({
      section: entry.id,
      label: entry.label,
      aliases: [...formerNamesOf(entry.label), ...(OLD_WORDS_OF_RULES_SECTION[entry.id] ?? [])],
    })),
  );

export const WORKSPACE_SEARCH_PLACES: ReadonlyArray<WorkspaceSearchPlace> = [
  { section: 'projects', label: NAMES.projects, aliases: formerNamesOf(NAMES.projects) },
  { section: 'models', label: NAMES.models, aliases: formerNamesOf(NAMES.models) },
  ...rulesPlaces(),
];
