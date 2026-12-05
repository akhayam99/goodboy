import type { AutoLevel } from '@goodboy/core/auto';
import { NAMES } from '../../shared/utils/names';
import { LEVEL_COPY, LEVEL_TITLE } from '../auto/level/levelCopy';

type SplitParams = {
  readonly workflow: AutoLevel;
  readonly lead: AutoLevel;
};

export const LEVEL_SETTING_COPY = {
  band: LEVEL_TITLE,
  label: 'New runs',
  help: 'What a new run does on its own. Never merges, releases or deploys.',
  split: ({ workflow, lead }: SplitParams): string =>
    `Workflows: ${workflow} ${LEVEL_COPY[workflow].name} · ${NAMES.lead}: ${lead} ${LEVEL_COPY[lead].name}. Pick one.`,
} as const;
