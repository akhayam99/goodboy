import type { MountId } from '@goodboy/types';
import type { OutsideText } from '../../../store/runtime/outsideText/types';

export type StartRunSources = Readonly<{
  threadIds: ReadonlyArray<string>;
  mountId: MountId | null;
  quote: string;
  outsideTexts?: ReadonlyArray<OutsideText>;
}>;
