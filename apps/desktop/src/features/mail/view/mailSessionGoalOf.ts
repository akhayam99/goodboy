import type { MailWork } from '../rules/mailRuleTypes';
import { mailItemPartsOf } from './mailItemPartsOf';

type Params = {
  readonly work: MailWork;
  readonly item: string | null;
};

export const mailSessionGoalOf = ({ work, item }: Params): string => {
  const parts = item === null ? null : mailItemPartsOf({ item });
  if (parts === null) {
    return '';
  }
  const { repo, mark, target } = parts;
  const place = mark === '@' ? `${repo} on ${target}` : `${repo}${mark}${target}`;
  return work === 'cause' ? `Find why the checks of ${place} fail` : `Work on ${place}`;
};
