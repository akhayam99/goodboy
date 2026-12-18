import { AUTO_CROSSING_REPORT_CHARS } from './crossingLimits';
import type { CrossingPath } from './crossingPathOf';
import type { AutoJobName } from './jobs';

type AnswerParams = {
  readonly path: CrossingPath;
  readonly job: AutoJobName;
  readonly report: string | null;
  readonly handoverId: string | null;
};

export const crossingAnswerOf = ({ path, job, report, handoverId }: AnswerParams): string => {
  if (path === 'noted') {
    return `Noted for your parent: go on without the ${job}.`;
  }
  if (path === 'handover') {
    return `The Lead has it as ${handoverId ?? 'a handover'}: go on without it.`;
  }
  const text = (report ?? '').trim();
  if (text === '') {
    return `The ${job} sub-agent finished and wrote no report.`;
  }
  return text.length > AUTO_CROSSING_REPORT_CHARS
    ? `${text.slice(0, AUTO_CROSSING_REPORT_CHARS)}...`
    : text;
};
