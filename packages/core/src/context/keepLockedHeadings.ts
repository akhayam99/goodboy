import { leadSectionBodyOf } from './leadSectionBodyOf';
import { leadSummaryOf } from './leadSummaryOf';
import { LEAD_SUMMARY_HEADINGS } from './slots';

type Params = {
  readonly next: string;
  readonly current: string;
  readonly headings: ReadonlyArray<string>;
};

type PickParams = Params & {
  readonly heading: string;
};

const headingBodyOf = ({ next, current, headings, heading }: PickParams): string =>
  leadSectionBodyOf({ text: headings.includes(heading) ? current : next, heading });

export const keepLockedHeadings = ({ next, current, headings }: Params): string =>
  leadSummaryOf({
    constraints: headingBodyOf({
      next,
      current,
      headings,
      heading: LEAD_SUMMARY_HEADINGS.constraints,
    }),
    failed: headingBodyOf({ next, current, headings, heading: LEAD_SUMMARY_HEADINGS.failed }),
  });
