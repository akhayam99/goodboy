import type { ReportLinkOpened } from './components/ReportComposer';

const SEND_FAILURE_CAP = 160;

type Params = {
  readonly opened: ReportLinkOpened;
};

export const openedLinkMessage = ({ opened }: Params): string => {
  const next = opened.overflows
    ? "The rest didn't fit the link and is on your clipboard. Paste it into the issue, then submit."
    : 'Submit the form in your browser.';
  if (opened.sendFailure === null) {
    return next;
  }
  return `GitHub didn't take it: ${opened.sendFailure.slice(0, SEND_FAILURE_CAP)}. Your text is open in the browser. ${next}`;
};
