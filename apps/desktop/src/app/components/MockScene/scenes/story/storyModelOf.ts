import type { ProviderId } from '@goodboy/types';

export type StoryModelTier = 'heavy' | 'standard' | 'light';

type Params = {
  readonly provider: ProviderId;
  readonly tier: StoryModelTier;
};

const CLAUDE = {
  heavy: 'claude-opus-5-5',
  standard: 'claude-sonnet-5-5',
  light: 'claude-haiku-4-5',
} as const satisfies Readonly<Record<StoryModelTier, string>>;

export const storyModelOf = ({ provider, tier }: Params): string => {
  if (provider === 'anthropic') {
    return CLAUDE[tier];
  }
  return provider === 'cursor' ? 'composer-2.5' : 'gpt-5.6-sol';
};
