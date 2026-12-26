import { hostReasonOf } from './hostReasonOf';
import type { HostEvent, HostEventKind, MailItem } from './mailRuleTypes';

type Params = { readonly mail: MailItem };

type ThreadNumberParams = Params & { readonly repoName: string };

const SENDER = 'notifications@github.com';
const ITEM_ID = /^<?([\w.-]{1,100}\/[\w.-]{1,100})\/(?:pull|issues?)\/(\d{1,9})\b/;
const LIST_ID = /^([\w.-]{1,100}\/[\w.-]{1,100})\s/;
const SUBJECT_NUMBER = /\((?:PR|Issue) #(\d{1,9})\)\s{0,5}$/;
const RUN =
  /^\[([\w.-]{1,100}\/[\w.-]{1,100})\] (?:PR )?run ([a-z]{1,20})\b.{0,200} - (\S{1,200}) \([0-9a-f]{7,40}\)$/i;
const CLOSED = /^(?:Merged|Closed) #\d{1,9}\b/m;
const RUN_KINDS: ReadonlyMap<string, HostEventKind> = new Map([
  ['failed', 'failed'],
  ['passed', 'passed'],
  ['succeeded', 'passed'],
  ['fixed', 'passed'],
]);

const threadIdsOf = ({ mail }: Params): ReadonlyArray<RegExpExecArray> =>
  [mail.id, ...mail.refs].map((id) => ITEM_ID.exec(id)).filter((match) => match !== null);

const threadNumberOf = ({ mail, repoName }: ThreadNumberParams): string | null => {
  const thread = threadIdsOf({ mail }).find((match) => match[1] === repoName);
  return thread?.[2] ?? SUBJECT_NUMBER.exec(mail.subject)?.[1] ?? null;
};

export const githubEventOf = ({ mail }: Params): HostEvent | null => {
  const reason = mail.headers['x-github-reason'];
  if (reason === undefined || mail.from.address !== SENDER) {
    return null;
  }
  const run = RUN.exec(mail.subject);
  if (run !== null) {
    const repo = `github:${run[1] ?? ''}`;
    const kind = RUN_KINDS.get((run[2] ?? '').toLowerCase()) ?? 'update';
    return { item: `${repo}@${run[3] ?? ''}`, repo, kind };
  }
  const repoName =
    LIST_ID.exec(mail.headers['list-id'] ?? '')?.[1] ?? threadIdsOf({ mail })[0]?.[1];
  if (repoName === undefined) {
    return null;
  }
  const repo = `github:${repoName}`;
  const kind = hostReasonOf({ reason });
  if (kind === 'security') {
    return { item: `${repo}:security`, repo, kind };
  }
  const number = threadNumberOf({ mail, repoName });
  if (number === null) {
    return { item: repo, repo, kind };
  }
  return { item: `${repo}#${number}`, repo, kind: CLOSED.test(mail.text) ? 'closed' : kind };
};
