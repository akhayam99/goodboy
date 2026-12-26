import { formatDuration } from '../../../../shared/utils/time/formatDuration';

type Params = {
  readonly elapsedMs: number;
};

export const elapsedWordOf = ({ elapsedMs }: Params): string =>
  formatDuration({ durationMs: elapsedMs }) ?? '0s';
