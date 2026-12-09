import { NAMES } from '../../shared/utils/names';

export const LEVEL_SETTING_COPY = {
  band: 'New runs',
  label: 'Level',
  help: 'What a new run does on its own. Never merges, releases or deploys.',
  split: `Workflows and the ${NAMES.lead} use different levels. Pick one level.`,
} as const;
