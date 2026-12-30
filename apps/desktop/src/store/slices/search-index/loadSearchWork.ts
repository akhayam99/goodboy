import type { SEARCH_WORK } from './searchWork';

export const loadSearchWork = async (): Promise<typeof SEARCH_WORK> =>
  (await import('./searchWork')).SEARCH_WORK;
