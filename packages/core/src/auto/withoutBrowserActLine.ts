import { browserActOpeningOf } from './browserActOpeningOf';

type Params = {
  readonly kickoff: string;
  readonly tabId: string;
  readonly site: string;
};

const PARAGRAPH = '\n\n';

export const withoutBrowserActLine = ({ kickoff, tabId, site }: Params): string => {
  const opening = browserActOpeningOf({ tabId, site });
  return kickoff
    .split(PARAGRAPH)
    .filter((paragraph) => !paragraph.startsWith(opening))
    .join(PARAGRAPH);
};
