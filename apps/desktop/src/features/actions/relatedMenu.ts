import type { ObjectTarget } from './types';

export type RelatedMenu = {
  readonly label: string;
  readonly target: ObjectTarget;
  readonly blockedReasons: Readonly<Record<string, string>>;
};
