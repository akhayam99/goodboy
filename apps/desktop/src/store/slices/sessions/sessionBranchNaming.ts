import {
  DEFAULT_BRANCH_TEMPLATE,
  NO_TASK_BRANCH_TEMPLATE,
  slugify,
  trimSlugAtWord,
  type BranchValues,
} from '@goodboy/core/slug';
import { branchTypeOf, type BranchType } from './branchTypeOf';
import { UNTITLED_BASE } from '../../../shared/utils/sessionTitle';
import { englishSlugCache } from './englishSlug/englishSlugCache';
import { firstTaskIdentifier } from './firstTaskIdentifier';
import { goalBranchSlug } from './goalBranchSlug';
import { goalWithoutTask } from './goalWithoutTask';

const SLUG_MAX_LENGTH = 40;
const UNTITLED_SLUG = 'session';
const IDENTIFIER_MAX_LENGTH = 16;
const MIN_WORDS_LENGTH = 8;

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
  readonly maxLength: number;
};

const goalSlug = ({ text, fallback, maxLength }: GoalSlugParams): string => {
  const english = englishSlugCache.read({ text })?.slug;
  if (english != null) {
    return trimSlugAtWord({ value: english, maxLength });
  }
  const meaningful = goalBranchSlug({ text, maxLength });
  if (meaningful !== '') {
    return meaningful;
  }
  return trimSlugAtWord({
    value: slugify({ input: text, maxLength: text.length, fallback }),
    maxLength,
  });
};

type TypedParams = {
  readonly type: BranchType;
  readonly words: string;
  readonly identifier?: string;
};

const typedSlug = ({ type, words, identifier }: TypedParams): string => {
  const rest =
    words === type ? '' : words.startsWith(`${type}-`) ? words.slice(type.length + 1) : words;
  return [type, identifier ?? '', rest].filter((part) => part !== '').join('-');
};

type TextSlugParams = {
  readonly text: string;
  readonly type: BranchType;
  readonly reserved: number;
  readonly fallback: string;
};

const slugWordsOf = ({ text, type, reserved, fallback }: TextSlugParams): string =>
  goalSlug({
    text,
    fallback,
    maxLength: Math.max(SLUG_MAX_LENGTH - type.length - 1 - reserved, MIN_WORDS_LENGTH),
  });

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
    const text = goalWithoutTask({ goal, identifier });
    const type = branchTypeOf({ text });
    if (template === DEFAULT_BRANCH_TEMPLATE) {
      const key = slugify({ input: identifier, maxLength: IDENTIFIER_MAX_LENGTH, fallback: '' });
      const words = slugWordsOf({ text, type, reserved: key.length + 1, fallback: '' });
      return {
        template: NO_TASK_BRANCH_TEMPLATE,
        values: { ...base, slug: typedSlug({ type, words, identifier: key }) },
      };
    }
    const words = slugWordsOf({ text, type, reserved: 0, fallback: '' });
    return {
      template,
      values: { ...base, 'task-id': identifier, slug: typedSlug({ type, words }) },
    };
  }
  const trimmedGoal = goal.trim();
  if (trimmedGoal === '' || trimmedGoal === UNTITLED_BASE) {
    return { template, values: { ...base, slug: UNTITLED_SLUG } };
  }
  const type = branchTypeOf({ text: trimmedGoal });
  const words = slugWordsOf({ text: trimmedGoal, type, reserved: 0, fallback: UNTITLED_SLUG });
  return { template, values: { ...base, slug: typedSlug({ type, words }) } };
};
