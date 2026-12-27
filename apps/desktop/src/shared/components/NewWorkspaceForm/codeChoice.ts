import type { FoundRepository } from '@goodboy/types';

export type CodeChoice = {
  readonly path: string;
  readonly name: string;
  readonly detail: string;
  readonly lastUsedAt: number | null;
  readonly repositories: ReadonlyArray<FoundRepository>;
};
