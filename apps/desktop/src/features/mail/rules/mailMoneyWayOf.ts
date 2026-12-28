import { mailMoneyWaysOf, type MailMoneyWay } from './mailMoneyWaysOf';

type Params = {
  readonly subject: string;
  readonly text: string;
};

export const mailMoneyWayOf = ({ subject, text }: Params): MailMoneyWay | null => {
  const ways = mailMoneyWaysOf({ subject, text });
  const [way] = ways;
  return ways.size === 1 && way !== undefined ? way : null;
};
