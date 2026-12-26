import type { ProviderId } from '@goodboy/types';

type KeyPage = {
  readonly url: string;
  readonly sourceUrl: string;
};

export const KEY_PAGES: Readonly<Partial<Record<ProviderId, KeyPage>>> = {
  openrouter: {
    url: 'https://openrouter.ai/keys',
    sourceUrl: 'https://openrouter.ai/docs/api/reference/authentication',
  },
};
