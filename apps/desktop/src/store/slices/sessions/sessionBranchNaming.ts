import {
  NO_TASK_BRANCH_TEMPLATE,
  slugify,
  trimSlugAtWord,
  type BranchValues,
} from '@goodboy/core/slug';
import { UNTITLED_BASE } from '../../../shared/utils/sessionTitle';
import { englishSlugCache } from './englishSlug/englishSlugCache';
import { firstTaskIdentifier } from './firstTaskIdentifier';
import { goalBranchSlug } from './goalBranchSlug';
import { goalWithoutTask } from './goalWithoutTask';

const SLUG_MAX_LENGTH = 40;
const UNTITLED_SLUG = 'session';

export type BranchNaming = {
  readonly template: string;
  readonly values: BranchValues;
};

type Params = {
  readonly template: string;
  readonly prefix: string;
  readonly user: string | null;
  readonly goal: string;
  readonly explicitSlug?: string;
  readonly taskIdentifiers?: ReadonlyArray<string>;
};

type GoalSlugParams = {
  readonly text: string;
  readonly fallback: string;
};

const goalSlug = ({ text, fallback }: GoalSlugParams): string => {
  const english = englishSlugCache.read({ text })?.slug;
  if (english != null) {
    return english;
  }
  const meaningful = goalBranchSlug({ text, maxLength: SLUG_MAX_LENGTH });
  if (meaningful !== '') {
    return meaningful;
  }
  return trimSlugAtWord({
    value: slugify({ input: text, maxLength: text.length, fallback }),
    maxLength: SLUG_MAX_LENGTH,
  });
};

export const sessionBranchNaming = ({
  template,
  prefix,
  user,
  goal,
  explicitSlug,
  taskIdentifiers = [],
}: Params): BranchNaming => {
  if (explicitSlug !== undefined) {
    return { template: NO_TASK_BRANCH_TEMPLATE, values: { prefix, slug: explicitSlug } };
  }
  const base: BranchValues = user === null ? { prefix } : { prefix, user };
  const identifier = firstTaskIdentifier({ taskIdentifiers });
  if (identifier !== undefined) {
    return {
      template,
      values: {
        ...base,
        'task-id': identifier,
        slug: goalSlug({ text: goalWithoutTask({ goal, identifier }), fallback: '' }),
      },
    };
  }
  const trimmedGoal = goal.trim();
  if (trimmedGoal === '' || trimmedGoal === UNTITLED_BASE) {
    return { template, values: { ...base, slug: UNTITLED_SLUG } };
  }
  return {
    template,
    values: { ...base, slug: goalSlug({ text: trimmedGoal, fallback: UNTITLED_SLUG }) },
  };
};
