import type { MailWork } from '../rules/mailRuleTypes';

type Params = {
  readonly work: MailWork;
  readonly item: string | null;
};

const ITEM = /^(?:github|gitlab):([\w.-]{1,100}\/[\w.-]{1,100}[#!]\d{1,9})$/;

export const mailSessionGoalOf = ({ work, item }: Params): string => {
  const place = item === null ? undefined : ITEM.exec(item)?.[1];
  if (place === undefined) {
    return '';
  }
  return work === 'cause' ? `Find why the checks of ${place} fail` : `Work on ${place}`;
};
