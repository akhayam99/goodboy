import type { DemoHint } from './hints/demoHintTypes';
import { BRING_HINTS } from './hints/bringHints';
import { RUN_HINTS } from './hints/runHints';
import { SETUP_HINTS } from './hints/setupHints';
import { SHIP_HINTS } from './hints/shipHints';
import { DEMO_GROUPS, type DemoGroup } from './demoGroups';

export type DemoBeat = {
  readonly scene: string;
  readonly params?: Readonly<Record<string, string>>;
};

export type DemoChapter = DemoGroup & {
  readonly hints: ReadonlyArray<DemoHint>;
  readonly beats: ReadonlyArray<DemoBeat>;
  readonly isContinuation?: boolean;
};

export const DEMO_CHAPTERS: readonly [DemoChapter, ...ReadonlyArray<DemoChapter>] = [
  {
    ...DEMO_GROUPS.setup,
    hints: SETUP_HINTS,
    beats: [{ scene: 'story-bring' }],
  },
  {
    ...DEMO_GROUPS.bring,
    hints: BRING_HINTS,
    beats: [{ scene: 'story-start' }],
  },
  {
    ...DEMO_GROUPS.run,
    hints: RUN_HINTS,
    beats: [{ scene: 'story-run' }],
    isContinuation: true,
  },
  {
    ...DEMO_GROUPS.ship,
    hints: SHIP_HINTS,
    beats: [{ scene: 'story-review' }],
  },
];
