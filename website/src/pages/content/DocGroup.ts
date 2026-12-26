import type { DocSummary } from './DocSummary';

export type DocGroup = {
  readonly id: string;
  readonly title: string;
  readonly docs: readonly DocSummary[];
};
