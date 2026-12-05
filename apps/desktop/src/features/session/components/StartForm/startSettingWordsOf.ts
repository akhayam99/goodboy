import { formatUsd } from '@goodboy/ui';
import type { AutoLevel } from '@goodboy/core/auto';
import type { WorkflowSpendLimitMode } from '@goodboy/types';
import { LEVEL_COPY, LEVEL_TITLE } from '../../../auto/level/levelCopy';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import type { StartSettingKey } from './startFormKinds';
import type { StartSettingWords } from './startSettingsOf';

const WORDS = START_KIND_COPY.words;

type ProjectsParams = {
  readonly names: ReadonlyArray<string>;
};

const projectWordsOf = ({ names }: ProjectsParams): StartSettingWords => {
  const [first] = names;
  if (first === undefined) {
    return { lead: WORDS.projects, value: WORDS.projectsAuto };
  }
  if (names.length === 1) {
    return { lead: '', value: first };
  }
  return { lead: '', value: WORDS.projectCount({ count: names.length }) };
};

type Params = {
  readonly level: AutoLevel | null;
  readonly limitUsd: number | null;
  readonly limitMode: WorkflowSpendLimitMode;
  readonly replies: string;
  readonly hasOwnGuidance: boolean;
  readonly projectNames: ReadonlyArray<string> | null;
};

export const startSettingWordsOf = ({
  level,
  limitUsd,
  limitMode,
  replies,
  hasOwnGuidance,
  projectNames,
}: Params): Readonly<Record<StartSettingKey, StartSettingWords | null>> => ({
  level:
    level === null
      ? null
      : { lead: LEVEL_TITLE, value: `${level}, ${LEVEL_COPY[level].name.toLowerCase()}` },
  limit: {
    lead: WORDS.limit,
    value:
      limitUsd === null
        ? WORDS.limitNone
        : `${formatUsd(limitUsd)}, ${limitMode === 'pause' ? WORDS.limitPause : WORDS.limitWarn}`,
  },
  replies: { lead: WORDS.replies, value: replies.toLowerCase() },
  guidance: hasOwnGuidance
    ? { lead: START_KIND_COPY.guidance.label, value: WORDS.guidanceOwn }
    : null,
  where: projectNames === null ? null : projectWordsOf({ names: projectNames }),
});
