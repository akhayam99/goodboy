import { HERE_KEY } from './HERE_KEY';
import type { LookSource } from './threadLookTypes';

type Params = { readonly cover: string | null };

export const threadSourceOf = ({ cover }: Params): LookSource => ({
  key: HERE_KEY,
  label: cover === null ? 'This thread' : `${cover.charAt(0).toUpperCase()}${cover.slice(1)}`,
  read: 'whole',
  place: null,
  replaces: [],
});
