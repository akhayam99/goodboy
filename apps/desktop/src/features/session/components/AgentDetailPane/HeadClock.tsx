import type { IsoDateTime } from '@goodboy/types';
import { TailClock } from '../../../live-state/TailClock';

type Props = {
  readonly startedAt: IsoDateTime;
};

export const HeadClock = ({ startedAt }: Props) => (
  <span data-head-clock="" data-head-drops="second" className="flex shrink-0 @max-2xl:hidden">
    <TailClock startedAt={startedAt} stepAgentId={null} isRunning />
  </span>
);
