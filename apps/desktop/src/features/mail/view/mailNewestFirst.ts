import type { MailViewRow } from './mailViewTypes';

type Params = {
  readonly left: MailViewRow;
  readonly right: MailViewRow;
};

export const mailNewestFirst = ({ left, right }: Params): number => {
  const gap = right.lastMailAt - left.lastMailAt;
  return gap !== 0 ? gap : left.key.localeCompare(right.key);
};
