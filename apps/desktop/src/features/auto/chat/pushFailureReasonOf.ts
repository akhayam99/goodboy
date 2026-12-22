import { HOOK_FAILED_TITLE } from '@goodboy/core/auto/publish';

type Params = {
  readonly text: string;
};

type PushFailure = {
  readonly reason: string;
  readonly detail: string | null;
};

const SHORT_LIMIT = 240;

const SHELL_LINE = /^(error|fatal|remote|warning|hint|To)\b|Command failed/i;

const UNKNOWN_REASON = "The push didn't go through. Push again, or open the detail for the cause.";

type Reason = {
  readonly pattern: RegExp;
  readonly reason: string;
  readonly hasDetail: boolean;
};

const REASONS: ReadonlyArray<Reason> = [
  {
    pattern: /^The project's pre-push hook failed|ERROR run failed/i,
    reason: "The project's pre-push hook failed. Fix what it reports, then push again.",
    hasDetail: true,
  },
  {
    pattern:
      /remote rejected|GH006|GH013|protected branch|not allowed to (force )?push|disallow rewriting history|branch (restriction|permission)/i,
    reason: "The remote's rules refused this push. Check the branch rules there.",
    hasDetail: true,
  },
  {
    pattern: /did not finish its work/i,
    reason: 'The agent stopped before it finished, so nothing was pushed. Ask it to finish first.',
    hasDetail: false,
  },
  {
    pattern: /checks are red/i,
    reason: 'The checks are red, so nothing was pushed. Fix them, then push again.',
    hasDetail: false,
  },
  {
    pattern: /^Origin changed/,
    reason: 'Origin changed since the checks. Push again to read it fresh.',
    hasDetail: false,
  },
  {
    pattern: /stale info|non-fast-forward|fetch first|\[rejected\]/i,
    reason: 'Origin changed since the checks. Push again to read it fresh.',
    hasDetail: true,
  },
  {
    pattern: /lease push needs|expects on origin/i,
    reason: "Origin couldn't be read. Push again to read it fresh.",
    hasDetail: false,
  },
  {
    pattern: /permission|denied|403|authentication failed/i,
    reason: 'The remote refused access to the branch.',
    hasDetail: true,
  },
  {
    pattern: /could not resolve host|timed out|unable to access/i,
    reason: "Couldn't reach the remote. Check the connection, then push again.",
    hasDetail: true,
  },
];

type SentenceParams = {
  readonly text: string;
};

const asSentenceOf = ({ text }: SentenceParams): string => {
  const first = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(first) ? first : `${first}.`;
};

const rawLinesOf = ({ text }: SentenceParams): string | null => {
  const body = text.startsWith(HOOK_FAILED_TITLE) ? text.slice(HOOK_FAILED_TITLE.length) : text;
  const detail = body.trim();
  return detail === '' ? null : detail;
};

export const pushFailureReasonOf = ({ text }: Params): PushFailure => {
  const trimmed = text.trim();
  const known = REASONS.find(({ pattern }) => pattern.test(trimmed));
  if (known !== undefined) {
    return { reason: known.reason, detail: known.hasDetail ? rawLinesOf({ text: trimmed }) : null };
  }
  const isShort =
    trimmed.length <= SHORT_LIMIT && !trimmed.includes('\n') && !SHELL_LINE.test(trimmed);
  if (isShort && trimmed !== '') {
    return { reason: asSentenceOf({ text: trimmed }), detail: null };
  }
  return { reason: UNKNOWN_REASON, detail: trimmed === '' ? null : trimmed };
};
