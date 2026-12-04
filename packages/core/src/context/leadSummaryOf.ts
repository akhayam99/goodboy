import { LEAD_SUMMARY_HEADINGS } from './slots';

type Params = {
  readonly constraints: string;
  readonly failed: string;
};

export const leadSummaryOf = ({ constraints, failed }: Params): string =>
  [
    `#### ${LEAD_SUMMARY_HEADINGS.constraints}`,
    constraints.trim(),
    '',
    `#### ${LEAD_SUMMARY_HEADINGS.failed}`,
    failed.trim(),
  ].join('\n');
