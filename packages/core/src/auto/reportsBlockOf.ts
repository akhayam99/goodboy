import { untrustedBlock } from '../untrustedBlock';
import type { DeliveryArtifactBody } from './digest';
import { AUTO_REPORT_CHARS, AUTO_REPORTS_CHARS } from './limits';
import { oneLine } from './oneLine';

type Params = {
  readonly reports: ReadonlyArray<DeliveryArtifactBody>;
};

const TITLE_CHARS = 160;

export const reportsBlockOf = ({ reports }: Params): string => {
  let room = AUTO_REPORTS_CHARS;
  const blocks: string[] = [];
  for (const report of reports) {
    const size = Math.min(room, AUTO_REPORT_CHARS, report.body.length);
    if (size <= 0) {
      continue;
    }
    room -= size;
    const cut = report.body.length - size;
    const text =
      cut === 0 ? report.body : `${report.body.slice(0, size)}\n[cut: ${cut} more characters]`;
    blocks.push(
      untrustedBlock({
        source: `${report.kind} ${report.id} v${report.revision} "${oneLine({ text: report.title, max: TITLE_CHARS })}"`,
        text,
      }),
    );
  }
  return blocks.length === 0
    ? ''
    : ['WHAT YOUR AGENTS WROTE EARLIER, NEWEST FIRST', ...blocks].join('\n\n');
};
