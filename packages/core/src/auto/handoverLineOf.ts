import { AUTO_CROSSING_BRIEF_CHARS } from './crossingLimits';
import type { AutoJobName } from './jobs';
import { oneLine } from './oneLine';

type LineParams = {
  readonly handoverId: string;
  readonly fromLabel: string;
  readonly fromJob: AutoJobName;
  readonly job: AutoJobName;
  readonly area: string | null;
  readonly brief: string;
};

export const handoverLineOf = ({
  handoverId,
  fromLabel,
  fromJob,
  job,
  area,
  brief,
}: LineParams): string => {
  const where = area === null ? '' : ` in ${area}`;
  const text = oneLine({ text: brief, max: AUTO_CROSSING_BRIEF_CHARS });
  return `${handoverId} from ${fromLabel} ${fromJob}: ${job}${where}: ${text}`;
};
