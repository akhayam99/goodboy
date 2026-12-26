import type { MailContext, MailItem } from './mailRuleTypes';

type Params = { readonly mails: ReadonlyArray<MailItem>; readonly context: MailContext };

const MAX_TEXT = 4000;
const ITEM_URL =
  /https:\/\/(github|gitlab)\.com\/([\w.-]{1,100}\/[\w.-]{1,100})\/(?:-\/)?(pull|issues|merge_requests)\/(\d{1,9})\b/g;
const ISSUE_KEY = /\b[A-Z]{2,10}-\d{1,6}\b/g;

export const mailItemsOf = ({ mails, context }: Params): ReadonlyArray<string> => {
  const text = mails.map((mail) => `${mail.subject}\n${mail.text.slice(0, MAX_TEXT)}`).join('\n');
  const known = new Set(context.openWork.flatMap((work) => work.items));
  const linked = [...text.matchAll(ITEM_URL)].flatMap(([, host, name, path, number]) => {
    const repo = `${host ?? ''}:${name ?? ''}`;
    const mark = path === 'merge_requests' ? '!' : '#';
    return context.projects.includes(repo) ? [`${repo}${mark}${number ?? ''}`] : [];
  });
  const keys = (text.match(ISSUE_KEY) ?? []).filter((key) => known.has(key));
  return [...new Set([...linked, ...keys])];
};
