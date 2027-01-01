import { TASKS } from '@goodboy/core/settings';
import type { PlanPage } from '../settings/workspaceSettings/planPages';
import { SECRETS_ROW } from '../settings/secretsRow';
import { FORMER_RULES_SECTIONS, RULES_SECTIONS, type RulesSection } from './rulesSection';
import type { WorkspaceTab } from './workspaceTab';

export type WorkspaceAddress = {
  readonly tab: WorkspaceTab;
  readonly section: string | null;
  readonly row?: string;
};

type RulesParams = {
  readonly section: RulesSection;
};

const rulesAt = ({ section }: RulesParams): WorkspaceAddress => ({ tab: 'rules', section });

const PERMISSIONS: WorkspaceAddress = {
  ...rulesAt({ section: 'initiative' }),
  row: 'permission-rules',
};

const OVERVIEW: WorkspaceAddress = { tab: 'overview', section: null };

const PROJECTS: WorkspaceAddress = { tab: 'projects', section: null };

const WORKFLOWS: WorkspaceAddress = { tab: 'workflows', section: null };

const MODELS: WorkspaceAddress = { tab: 'models', section: null };

export const TRACK_WITH_GIT_SECTION_ID = 'track-with-git';

export const LEGACY_DEV_PROJECT_SECTION_ID = 'dev-project';

export const FOLDER_OPTIONS_SECTION_ID = 'folder-options';

export const DETAILS_SECTION_ID = 'details';

export const ADD_PROJECT_SECTION_ID = 'add-project';

const PLAN_PAGE_ADDRESS = {
  projects: PROJECTS,
  profile: rulesAt({ section: 'instructions' }),
  instructions: rulesAt({ section: 'instructions' }),
  general: rulesAt({ section: 'initiative' }),
  permissions: PERMISSIONS,
  branches: rulesAt({ section: 'branches' }),
  'review-replies': rulesAt({ section: 'review-replies' }),
} as const satisfies Record<PlanPage, WorkspaceAddress>;

const RULES_SECTION_ADDRESSES = [
  ...RULES_SECTIONS.map(({ id }): readonly [string, WorkspaceAddress] => [
    id,
    rulesAt({ section: id }),
  ]),
  ...Object.entries(FORMER_RULES_SECTIONS).map(
    ([former, section]): readonly [string, WorkspaceAddress] => [former, rulesAt({ section })],
  ),
];

export const WORKSPACE_ADDRESS_OF_SECTION: ReadonlyMap<string, WorkspaceAddress> = new Map<
  string,
  WorkspaceAddress
>([
  ...Object.entries(PLAN_PAGE_ADDRESS),
  ...RULES_SECTION_ADDRESSES,
  ['overview', OVERVIEW],
  ['models', MODELS],
  ...TASKS.map((task): readonly [string, WorkspaceAddress] => [task.id, MODELS]),
  ['workflows', WORKFLOWS],
  ['permissions', PERMISSIONS],
  ['trust', { ...PERMISSIONS, row: 'trusted-repositories' }],
  ['security-findings', { ...PERMISSIONS, row: SECRETS_ROW }],
  ['after-merge', rulesAt({ section: 'branches' })],
  [TRACK_WITH_GIT_SECTION_ID, { tab: 'projects', section: TRACK_WITH_GIT_SECTION_ID }],
  [LEGACY_DEV_PROJECT_SECTION_ID, { tab: 'projects', section: LEGACY_DEV_PROJECT_SECTION_ID }],
  [FOLDER_OPTIONS_SECTION_ID, { tab: 'projects', section: FOLDER_OPTIONS_SECTION_ID }],
  [DETAILS_SECTION_ID, { tab: 'projects', section: DETAILS_SECTION_ID }],
  [ADD_PROJECT_SECTION_ID, { tab: 'projects', section: ADD_PROJECT_SECTION_ID }],
]);

type SectionParams = {
  readonly section?: string | null;
};

export const workspaceAddressOf = ({ section }: SectionParams): WorkspaceAddress => {
  if (section == null) {
    return PROJECTS;
  }
  return WORKSPACE_ADDRESS_OF_SECTION.get(section) ?? PROJECTS;
};

export const isTrackWithGitSection = ({ section }: SectionParams): boolean =>
  section === TRACK_WITH_GIT_SECTION_ID || section === LEGACY_DEV_PROJECT_SECTION_ID;

export const isDetailsSection = ({ section }: SectionParams): boolean =>
  section === DETAILS_SECTION_ID;

export const isFolderOptionsSection = ({ section }: SectionParams): boolean =>
  section === FOLDER_OPTIONS_SECTION_ID;

export const isAddProjectSection = ({ section }: SectionParams): boolean =>
  section === ADD_PROJECT_SECTION_ID;
