type Params = {
  readonly text: string;
};

type PushFailure = {
  readonly reason: string;
  readonly detail: string | null;
};

const SHORT_LIMIT = 140;

const REASONS: ReadonlyArray<{ readonly pattern: RegExp; readonly reason: string }> = [
  {
    pattern: /permission|denied|403|authentication failed/i,
    reason: 'The remote refused access to the branch.',
  },
  {
    pattern: /stale info|non-fast-forward|fetch first|\[rejected\]/i,
    reason: 'The remote branch moved since the last fetch.',
  },
  {
    pattern: /could not resolve host|timed out|unable to access/i,
    reason: "Couldn't reach the remote.",
  },
  {
    pattern: /hook|exited \(\d+\)|exit code [1-9]|ERROR run failed/i,
    reason: 'A check before the push failed. Fix it and push again.',
  },
];

export const pushFailureReasonOf = ({ text }: Params): PushFailure => {
  const trimmed = text.trim();
  const known = REASONS.find(({ pattern }) => pattern.test(trimmed));
  if (known !== undefined) {
    return { reason: known.reason, detail: trimmed };
  }
  const isShort = trimmed.length <= SHORT_LIMIT && !trimmed.includes('\n');
  if (isShort) {
    return { reason: trimmed, detail: null };
  }
  const first = trimmed.split('\n').find((line) => line.trim() !== '') ?? trimmed;
  return { reason: first.trim().slice(0, SHORT_LIMIT), detail: trimmed };
};
