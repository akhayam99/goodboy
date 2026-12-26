import type { OpenQuestion } from '@goodboy/types';
import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';

export type ShownNeed = Readonly<{
  kind: NeedsYouItem['kind'] | 'none';
  question: OpenQuestion | null;
  inViewSinceMs: () => number | null;
}>;
