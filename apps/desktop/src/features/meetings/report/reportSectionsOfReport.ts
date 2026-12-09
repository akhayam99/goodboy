import type { MeetingReport, MeetingReportSection } from '@goodboy/types';
import { parseJsonOrNull } from '../../../shared/utils/parseJsonOrNull';
import { reportSectionsOf } from './reportSectionsOf';

type Params = {
  readonly report: MeetingReport;
};

export const reportSectionsOfReport = ({
  report,
}: Params): ReadonlyArray<MeetingReportSection> | null =>
  reportSectionsOf({ value: parseJsonOrNull({ raw: report.sectionsJson }) });
