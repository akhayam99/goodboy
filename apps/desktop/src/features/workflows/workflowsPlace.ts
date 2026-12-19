import type { StudioPlace } from '../../store/slices/navigation/studio';

export const WORKFLOWS_TAB_PLACE = {
  kind: 'workspace',
  tab: 'workflows',
  section: null,
} as const satisfies StudioPlace;

export const RUN_DEFAULTS_PLACE = {
  kind: 'workspace',
  tab: 'rules',
  section: 'initiative',
} as const satisfies StudioPlace;
