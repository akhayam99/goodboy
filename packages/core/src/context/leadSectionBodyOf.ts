import { parseSummaryDocument } from './summary-document';

type Params = {
  readonly text: string;
  readonly heading: string;
};

export const leadSectionBodyOf = ({ text, heading }: Params): string => {
  const wanted = heading.toLowerCase();
  const block = parseSummaryDocument({ text }).blocks.find(
    (candidate) => candidate.title.trim().toLowerCase() === wanted,
  );
  return block?.body?.trim() ?? '';
};
