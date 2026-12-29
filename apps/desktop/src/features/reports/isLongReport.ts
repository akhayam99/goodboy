import type { ReportOutlineEntry } from './reportOutline';

const LONG_REPORT_MIN_HEADINGS = 4;

const LONG_REPORT_MIN_CHARS = 1500;

type Params = {
  readonly outline: ReadonlyArray<ReportOutlineEntry>;
  readonly text: string;
};

export const isLongReport = ({ outline, text }: Params): boolean =>
  outline.length >= LONG_REPORT_MIN_HEADINGS && text.length >= LONG_REPORT_MIN_CHARS;
