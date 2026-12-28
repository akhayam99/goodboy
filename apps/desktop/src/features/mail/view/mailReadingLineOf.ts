import { countNoun } from '../../../shared/utils/countNoun';

type Params = {
  readonly addresses: ReadonlyArray<string>;
  readonly isWaking: boolean;
  readonly isBusy: boolean;
  readonly waitMs: number;
};

const MINUTE_MS = 60_000;

export const mailReadingLineOf = ({ addresses, isWaking, isBusy, waitMs }: Params): string => {
  if (isBusy) {
    const minutes = Math.ceil(waitMs / MINUTE_MS);
    if (minutes <= 0) {
      return 'Mail is busy with its own work. The read goes on by itself.';
    }
    const within = minutes === 1 ? 'a minute' : `${minutes} minutes`;
    return `Mail is busy with its own work. Next try within ${within}.`;
  }
  if (isWaking) {
    return 'Mail is still loading your messages.';
  }
  const [address] = addresses;
  const whose =
    addresses.length === 1 && address !== undefined
      ? address
      : countNoun({ count: addresses.length, one: 'mailbox', many: 'mailboxes' });
  return `Loading the last 30 days of ${whose}.`;
};
