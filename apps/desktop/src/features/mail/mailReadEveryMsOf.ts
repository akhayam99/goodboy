import type { MailInbox } from '../../store/slices/mail/state';
import { isMailTriedSoon } from './isMailTriedSoon';

type Params = {
  readonly inbox: MailInbox | undefined;
  readonly isHidden: boolean;
};

const MINUTE_MS = 60 * 1000;
const FAILED_MS = MINUTE_MS;
const CALM_MS = 5 * MINUTE_MS;
const HIDDEN_MS = 15 * MINUTE_MS;

export const mailReadEveryMsOf = ({ inbox, isHidden }: Params): number => {
  if (isHidden) {
    return HIDDEN_MS;
  }
  const hasFailed =
    (inbox?.error ?? null) !== null ||
    (inbox?.list?.failedAccounts ?? []).some((failure) => isMailTriedSoon({ failure }));
  return hasFailed ? FAILED_MS : CALM_MS;
};
